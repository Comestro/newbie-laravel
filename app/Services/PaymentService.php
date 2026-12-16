<?php

namespace App\Services;

use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function __construct(
        private AccountLedgerService $ledger,
        private PaymentAllocationService $allocations,
        private LifetimeShoppingService $lifetimeShopping,
    ) {
    }

    public function generateReceiptNumber(Payment $payment): string
    {
        return 'RCP-' . str_pad((string) $payment->id, 8, '0', STR_PAD_LEFT);
    }

    public function recordOfflinePayment(
        int $userId,
        float $amount,
        PaymentMethod $method,
        int $recordedBy,
        ?string $transactionReference = null,
        ?string $notes = null,
        ?int $orderId = null,
        ?string $idempotencyKey = null,
        bool $confirmImmediately = true,
    ): Payment {
        $amountPaise = AccountLedgerService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Payment amount must be greater than zero.');
        }

        $isPendingCheque = $method === PaymentMethod::CHEQUE && !$confirmImmediately;
        $status = $isPendingCheque ? PaymentStatus::PENDING : PaymentStatus::PAID;

        return DB::transaction(function () use (
            $userId,
            $amountPaise,
            $method,
            $recordedBy,
            $transactionReference,
            $notes,
            $orderId,
            $idempotencyKey,
            $status
        ) {
            $user = User::where('id', $userId)->lockForUpdate()->firstOrFail();

            if ($idempotencyKey) {
                $existing = Payment::where('idempotency_key', $idempotencyKey)->first();
                if ($existing) {
                    return $existing;
                }
            }

            $order = null;
            if ($orderId !== null) {
                $order = Order::where('id', $orderId)->where('user_id', $user->id)->firstOrFail();
            }

            $payment = Payment::create([
                'order_id' => $order?->id,
                'user_id' => $user->id,
                'payment_scope' => $order ? PaymentScope::ORDER : PaymentScope::ACCOUNT,
                'recorded_by' => $recordedBy,
                'gateway' => 'offline',
                'method' => $method,
                'status' => $status,
                'amount' => AccountLedgerService::fromPaise($amountPaise),
                'currency' => 'INR',
                'transaction_reference' => $transactionReference ? trim($transactionReference) : null,
                'idempotency_key' => $idempotencyKey,
                'notes' => $notes ? trim($notes) : null,
                'paid_at' => $status === PaymentStatus::PAID ? now() : null,
            ]);

            if ($status === PaymentStatus::PAID) {
                $payment->update([
                    'receipt_number' => $this->generateReceiptNumber($payment),
                ]);

                $this->ledger->postPaymentCredit($payment->fresh('order'), $recordedBy);
                $this->allocations->allocatePayment($payment->fresh(), $recordedBy);
                $this->syncDeliveredPaidOrdersForUser($user);
            }

            AuditLog::create([
                'user_id' => $recordedBy,
                'action' => $status === PaymentStatus::PAID ? 'payment_recorded' : 'payment_pending_recorded',
                'entity' => 'Payment',
                'entity_id' => $payment->id,
                'new_values' => [
                    'target_user_id' => $user->id,
                    'amount' => (float) $payment->amount,
                    'method' => $method->value,
                    'status' => $status->value,
                    'receipt_number' => $payment->receipt_number,
                ],
                'ip_address' => request()?->ip(),
            ]);

            return $payment->fresh();
        });
    }

    public function confirmPendingPayment(Payment $payment, int $actorId): Payment
    {
        return DB::transaction(function () use ($payment, $actorId) {
            /** @var Payment $locked */
            $locked = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            if ($locked->status === PaymentStatus::PAID) {
                return $locked;
            }

            if ($locked->status !== PaymentStatus::PENDING) {
                throw new \RuntimeException('Only pending payments can be confirmed.');
            }

            $locked->update([
                'status' => PaymentStatus::PAID,
                'paid_at' => $locked->paid_at ?? now(),
                'receipt_number' => $locked->receipt_number ?: $this->generateReceiptNumber($locked),
            ]);

            $this->ledger->postPaymentCredit($locked->fresh('order'), $actorId);
            $this->allocations->allocatePayment($locked->fresh(), $actorId);
            if ($locked->user) {
                $this->syncDeliveredPaidOrdersForUser($locked->user);
            }

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'payment_confirmed',
                'entity' => 'Payment',
                'entity_id' => $locked->id,
                'new_values' => ['status' => PaymentStatus::PAID->value, 'receipt_number' => $locked->receipt_number],
                'ip_address' => request()?->ip(),
            ]);

            return $locked->fresh();
        });
    }

    public function confirmRazorpayPayment(
        int $userId,
        float $amount,
        string $gatewayOrderId,
        string $gatewayPaymentId,
        ?string $gatewaySignature = null,
        ?int $orderId = null,
        ?array $payload = null,
        ?string $notes = null,
    ): Payment {
        $amountPaise = AccountLedgerService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Razorpay payment amount must be greater than zero.');
        }

        return DB::transaction(function () use (
            $userId,
            $amountPaise,
            $gatewayOrderId,
            $gatewayPaymentId,
            $gatewaySignature,
            $orderId,
            $payload,
            $notes
        ) {
            $user = User::where('id', $userId)->lockForUpdate()->firstOrFail();

            $existing = Payment::where('gateway', 'razorpay')
                ->where('gateway_payment_id', $gatewayPaymentId)
                ->lockForUpdate()
                ->first();

            if ($existing) {
                if ((int) $existing->user_id !== $user->id) {
                    throw new \RuntimeException('Payment ownership mismatch.');
                }

                if ($existing->status === PaymentStatus::PAID) {
                    return $existing;
                }
            }

            $order = null;
            if ($orderId !== null) {
                $order = Order::where('id', $orderId)->where('user_id', $user->id)->firstOrFail();
            }

            $payment = $existing ?: Payment::create([
                'order_id' => $order?->id,
                'user_id' => $user->id,
                'payment_scope' => $order ? PaymentScope::ORDER : PaymentScope::ACCOUNT,
                'gateway' => 'razorpay',
                'method' => PaymentMethod::ONLINE,
                'status' => PaymentStatus::PAID,
                'amount' => AccountLedgerService::fromPaise($amountPaise),
                'currency' => 'INR',
                'gateway_order_id' => $gatewayOrderId,
                'gateway_payment_id' => $gatewayPaymentId,
                'gateway_signature' => $gatewaySignature,
                'transaction_reference' => $gatewayPaymentId,
                'idempotency_key' => "rzp_pay:{$gatewayPaymentId}",
                'payload' => $payload,
                'notes' => $notes,
                'paid_at' => now(),
            ]);

            $payment->update([
                'status' => PaymentStatus::PAID,
                'paid_at' => $payment->paid_at ?? now(),
                'receipt_number' => $payment->receipt_number ?: $this->generateReceiptNumber($payment),
            ]);

            $this->ledger->postPaymentCredit($payment->fresh('order'), $user->id);
            $this->allocations->allocatePayment($payment->fresh(), $user->id);
            $this->syncDeliveredPaidOrdersForUser($user);

            return $payment->fresh();
        });
    }

    public function reversePayment(Payment $payment, int $actorId, ?string $reason = null): Payment
    {
        return DB::transaction(function () use ($payment, $actorId, $reason) {
            /** @var Payment $locked */
            $locked = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            if ($locked->status === PaymentStatus::FAILED) {
                return $locked;
            }

            $this->allocations->reverseAllocationsForPayment($locked, $actorId);
            $this->ledger->postPaymentReversal($locked, $actorId, $reason);

            $locked->update([
                'status' => PaymentStatus::FAILED,
                'notes' => trim(($locked->notes ? $locked->notes . "\n" : '') . 'Reversed: ' . ($reason ?: 'Manual reversal')),
            ]);

            if ($locked->user) {
                $this->syncDeliveredPaidOrdersForUser($locked->user);
            }

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'payment_reversed',
                'entity' => 'Payment',
                'entity_id' => $locked->id,
                'new_values' => ['reason' => $reason],
                'ip_address' => request()?->ip(),
            ]);

            return $locked->fresh();
        });
    }

    public function syncDeliveredPaidOrdersForUser(User $user): void
    {
        $this->lifetimeShopping->syncForUser($user);
    }
}
