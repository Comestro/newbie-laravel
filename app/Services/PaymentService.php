<?php

namespace App\Services;

use App\Enums\OrderStatus;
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
        private PayLaterService $payLater,
        private LifetimeShoppingService $lifetimeShopping,
    ) {}

    public function generateReceiptNumber(Payment $payment): string
    {
        return 'RCP-'.str_pad((string) $payment->id, 8, '0', STR_PAD_LEFT);
    }

    public function recordPayLaterRepayment(
        int $userId,
        float $amount,
        PaymentMethod $method,
        int $recordedBy,
        ?string $transactionReference = null,
        ?string $notes = null,
        ?string $idempotencyKey = null,
        bool $confirmImmediately = true,
    ): Payment {
        $amountPaise = PayLaterService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Payment amount must be greater than zero.');
        }

        $isPendingCheque = $method === PaymentMethod::CHEQUE && ! $confirmImmediately;
        $status = $isPendingCheque ? PaymentStatus::PENDING : PaymentStatus::PAID;

        return DB::transaction(function () use (
            $userId,
            $amountPaise,
            $method,
            $recordedBy,
            $transactionReference,
            $notes,
            $idempotencyKey,
            $status
        ) {
            User::where('id', $userId)->lockForUpdate()->firstOrFail();

            if ($idempotencyKey) {
                $existing = Payment::where('idempotency_key', $idempotencyKey)->first();
                if ($existing) {
                    return $existing;
                }
            }

            $payment = Payment::create([
                'order_id' => null,
                'user_id' => $userId,
                'payment_scope' => PaymentScope::PAY_LATER,
                'recorded_by' => $recordedBy,
                'gateway' => 'offline',
                'method' => $method,
                'status' => $status,
                'amount' => PayLaterService::toRupees($amountPaise),
                'currency' => 'INR',
                'transaction_reference' => $transactionReference,
                'idempotency_key' => $idempotencyKey,
                'notes' => $notes,
                'paid_at' => $status === PaymentStatus::PAID ? now() : null,
            ]);

            if ($status === PaymentStatus::PAID) {
                $payment->update(['receipt_number' => $this->generateReceiptNumber($payment)]);
                $this->payLater->postRepayment($payment->fresh(), $recordedBy);
            }

            AuditLog::create([
                'user_id' => $recordedBy,
                'action' => 'pay_later_repayment_recorded',
                'entity' => 'Payment',
                'entity_id' => $payment->id,
                'new_values' => [
                    'target_user_id' => $userId,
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

            User::where('id', $locked->user_id)->lockForUpdate()->firstOrFail();

            $locked->update([
                'status' => PaymentStatus::PAID,
                'paid_at' => now(),
                'receipt_number' => $locked->receipt_number ?: $this->generateReceiptNumber($locked),
            ]);

            if ($locked->payment_scope === PaymentScope::PAY_LATER) {
                $this->payLater->postRepayment($locked->fresh(), $actorId);
            }

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'payment_confirmed',
                'entity' => 'Payment',
                'entity_id' => $locked->id,
                'new_values' => [
                    'status' => PaymentStatus::PAID->value,
                    'receipt_number' => $locked->receipt_number,
                ],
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
        $amountPaise = PayLaterService::toPaise($amount);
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

            $existingByGatewayPayment = Payment::where('gateway', 'razorpay')
                ->where('gateway_payment_id', $gatewayPaymentId)
                ->lockForUpdate()
                ->first();

            if ($existingByGatewayPayment) {
                if ((int) $existingByGatewayPayment->user_id !== $userId) {
                    throw new \RuntimeException('This Razorpay payment belongs to a different user.');
                }
                if ($orderId && $existingByGatewayPayment->order_id && (int) $existingByGatewayPayment->order_id !== (int) $orderId) {
                    throw new \RuntimeException('This Razorpay payment has already been used for another order.');
                }
                if ($orderId && $existingByGatewayPayment->payment_scope === PaymentScope::PAY_LATER) {
                    throw new \RuntimeException('This Razorpay payment was already applied to Pay Later.');
                }
                if (! $orderId && $existingByGatewayPayment->order_id) {
                    throw new \RuntimeException('This Razorpay payment is already linked to an order.');
                }
                if ($existingByGatewayPayment->status === PaymentStatus::PAID) {
                    if (PayLaterService::toPaise($existingByGatewayPayment->amount) !== $amountPaise) {
                        throw new \RuntimeException('Razorpay payment amount mismatch.');
                    }

                    return $existingByGatewayPayment;
                }
            }

            $scope = $orderId ? PaymentScope::ORDER : PaymentScope::PAY_LATER;
            $payment = $existingByGatewayPayment;

            if (! $payment && $gatewayOrderId) {
                $payment = Payment::where('gateway', 'razorpay')
                    ->where('gateway_order_id', $gatewayOrderId)
                    ->where('user_id', $userId)
                    ->lockForUpdate()
                    ->first();
            }

            if ($payment && $payment->status === PaymentStatus::PAID) {
                return $payment;
            }

            if ($payment) {
                $payment->update([
                    'order_id' => $orderId ?? $payment->order_id,
                    'payment_scope' => $scope,
                    'gateway_payment_id' => $gatewayPaymentId,
                    'gateway_signature' => $gatewaySignature ?? $payment->gateway_signature,
                    'status' => PaymentStatus::PAID,
                    'amount' => PayLaterService::toRupees($amountPaise),
                    'payload' => $payload ?? $payment->payload,
                    'notes' => $notes ?? $payment->notes,
                    'paid_at' => $payment->paid_at ?: now(),
                    'receipt_number' => $payment->receipt_number ?: $this->generateReceiptNumber($payment),
                ]);
            } else {
                $payment = Payment::create([
                    'order_id' => $orderId,
                    'user_id' => $userId,
                    'payment_scope' => $scope,
                    'gateway' => 'razorpay',
                    'method' => PaymentMethod::ONLINE,
                    'status' => PaymentStatus::PAID,
                    'amount' => PayLaterService::toRupees($amountPaise),
                    'currency' => 'INR',
                    'gateway_order_id' => $gatewayOrderId,
                    'gateway_payment_id' => $gatewayPaymentId,
                    'gateway_signature' => $gatewaySignature,
                    'idempotency_key' => "rzp:{$gatewayPaymentId}",
                    'payload' => $payload,
                    'notes' => $notes,
                    'paid_at' => now(),
                ]);
                $payment->update(['receipt_number' => $this->generateReceiptNumber($payment)]);
            }

            if ($scope === PaymentScope::PAY_LATER) {
                $this->payLater->postRepayment($payment->fresh());
            } elseif ($orderId) {
                $order = Order::where('id', $orderId)->lockForUpdate()->first();
                if ($order) {
                    $order->update([
                        'paid_amount' => $order->total_amount,
                        'payment_status' => PaymentStatus::PAID,
                    ]);
                    if ($order->status === OrderStatus::DELIVERED) {
                        $this->lifetimeShopping->syncForUser($user);
                    }
                }
            }

            return $payment->fresh();
        });
    }

    public function reversePayment(Payment $payment, int $actorId, ?string $reason = null): Payment
    {
        return DB::transaction(function () use ($payment, $actorId, $reason) {
            /** @var Payment $locked */
            $locked = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== PaymentStatus::PAID) {
                throw new \RuntimeException('Only paid payments can be reversed.');
            }

            User::where('id', $locked->user_id)->lockForUpdate()->firstOrFail();

            if ($locked->payment_scope === PaymentScope::PAY_LATER) {
                $this->payLater->reverseRepayment($locked, $actorId, $reason);
            }

            $locked->update([
                'status' => PaymentStatus::FAILED,
                'notes' => trim(($locked->notes ? $locked->notes.' | ' : '').'Reversed: '.($reason ?: 'Admin reversal')),
            ]);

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
}
