<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Enums\RefundStatus;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RefundService
{
    public function __construct(
        private AccountLedgerService $ledger,
        private PaymentAllocationService $allocations,
        private RazorpayService $razorpay,
        private LifetimeShoppingService $lifetimeShopping,
    ) {
    }

    public function getUserMaxRefundablePaise(int $userId): int
    {
        $summary = $this->ledger->getSummary($userId);
        // Only positive advance balance (money actually received above net confirmed purchases & prior refunds) can be refunded as cash/online
        return max(0, AccountLedgerService::toPaise($summary['available_advance']));
    }

    public function createAndProcessRefund(
        int $userId,
        float $amount,
        string $refundMethod,
        string $reason,
        int $processedBy,
        ?int $orderId = null,
        ?int $paymentId = null,
        ?string $idempotencyKey = null,
        bool $completeImmediately = true,
    ): Refund {
        $amountPaise = AccountLedgerService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Refund amount must be greater than zero.');
        }

        $key = $idempotencyKey ?: ('refund:' . $userId . ':' . ($paymentId ?? 'acct') . ':' . ($orderId ?? 'none') . ':' . Str::uuid());

        return DB::transaction(function () use (
            $userId,
            $amountPaise,
            $refundMethod,
            $reason,
            $processedBy,
            $orderId,
            $paymentId,
            $key,
            $completeImmediately
        ) {
            $user = User::where('id', $userId)->lockForUpdate()->firstOrFail();

            $existing = Refund::where('idempotency_key', $key)->first();
            if ($existing) {
                return $existing;
            }

            $payment = null;
            if ($paymentId !== null) {
                $payment = Payment::where('id', $paymentId)->where('user_id', $user->id)->lockForUpdate()->firstOrFail();
                if ($payment->status !== PaymentStatus::PAID) {
                    throw new \RuntimeException('Only confirmed paid payments can be refunded.');
                }

                $alreadyRefundedOnPayment = $this->allocations->getPaymentRefundedPaise($payment->id);
                $paymentRemainingPaise = max(0, AccountLedgerService::toPaise($payment->amount) - $alreadyRefundedOnPayment);
                if ($amountPaise > $paymentRemainingPaise) {
                    throw new \RuntimeException('Refund amount exceeds remaining refundable amount on this payment.');
                }
            }

            $order = null;
            if ($orderId !== null) {
                $order = Order::where('id', $orderId)->where('user_id', $user->id)->lockForUpdate()->firstOrFail();
            }

            $maxRefundablePaise = $this->getUserMaxRefundablePaise($user->id);
            if ($amountPaise > $maxRefundablePaise) {
                throw new \RuntimeException(
                    'Refund amount exceeds available advance balance (₹' . AccountLedgerService::fromPaise($maxRefundablePaise) . '). Cancel/adjust the order first if reversing a purchase.'
                );
            }

            $gatewayRefundId = null;
            $status = $completeImmediately ? RefundStatus::COMPLETED : RefundStatus::PENDING;

            if ($completeImmediately && strtoupper($refundMethod) === 'RAZORPAY') {
                if (!$payment || !$payment->gateway_payment_id) {
                    throw new \RuntimeException('A Razorpay payment ID is required for gateway refunds.');
                }
                $rzpResponse = $this->razorpay->createRefund(
                    $payment->gateway_payment_id,
                    (float) AccountLedgerService::fromPaise($amountPaise),
                    ['reason' => $reason, 'user_id' => $user->id]
                );
                $gatewayRefundId = $rzpResponse['id'] ?? null;
            }

            $refund = Refund::create([
                'user_id' => $user->id,
                'order_id' => $order?->id,
                'payment_id' => $payment?->id,
                'refund_number' => 'TMP-' . Str::uuid(),
                'amount' => AccountLedgerService::fromPaise($amountPaise),
                'refund_method' => strtoupper($refundMethod),
                'status' => $status,
                'gateway_refund_id' => $gatewayRefundId,
                'idempotency_key' => $key,
                'reason' => trim($reason),
                'processed_by' => $processedBy,
                'refunded_at' => $status === RefundStatus::COMPLETED ? now() : null,
            ]);

            $refund->update([
                'refund_number' => 'RFD-' . str_pad((string) $refund->id, 8, '0', STR_PAD_LEFT),
            ]);

            if ($status === RefundStatus::COMPLETED) {
                $this->finalizeCompletedRefund($refund, $payment, $order, $processedBy);
            }

            return $refund->fresh();
        });
    }

    public function completePendingRefund(Refund $refund, int $actorId): Refund
    {
        return DB::transaction(function () use ($refund, $actorId) {
            /** @var Refund $locked */
            $locked = Refund::where('id', $refund->id)->lockForUpdate()->firstOrFail();
            if ($locked->status === RefundStatus::COMPLETED) {
                return $locked;
            }
            if ($locked->status !== RefundStatus::PENDING) {
                throw new \RuntimeException('Only pending refunds can be completed.');
            }

            $maxRefundablePaise = $this->getUserMaxRefundablePaise($locked->user_id);
            $amountPaise = AccountLedgerService::toPaise($locked->amount);
            if ($amountPaise > $maxRefundablePaise) {
                throw new \RuntimeException('Refund amount exceeds available advance balance.');
            }

            $locked->update([
                'status' => RefundStatus::COMPLETED,
                'refunded_at' => now(),
                'processed_by' => $actorId,
            ]);

            $payment = $locked->payment_id ? Payment::lockForUpdate()->find($locked->payment_id) : null;
            $order = $locked->order_id ? Order::lockForUpdate()->find($locked->order_id) : null;

            $this->finalizeCompletedRefund($locked, $payment, $order, $actorId);

            return $locked->fresh();
        });
    }

    private function finalizeCompletedRefund(Refund $refund, ?Payment $payment, ?Order $order, int $actorId): void
    {
        $this->ledger->postRefundDebit($refund, $actorId);

        if ($payment) {
            $refundedOnPayment = $this->allocations->getPaymentRefundedPaise($payment->id);
            $paymentTotalPaise = AccountLedgerService::toPaise($payment->amount);
            if ($refundedOnPayment >= $paymentTotalPaise) {
                $this->allocations->reverseAllocationsForPayment($payment, $actorId);
                $payment->update(['status' => PaymentStatus::REFUNDED]);
            }
        }

        if ($order) {
            $newRefundedPaise = AccountLedgerService::toPaise($order->refunded_amount ?? 0)
                + AccountLedgerService::toPaise($refund->amount);
            $order->update([
                'refunded_amount' => AccountLedgerService::fromPaise(
                    min(AccountLedgerService::toPaise($order->total_amount), $newRefundedPaise)
                ),
            ]);
            $this->allocations->syncOrderSettlement($order);
        }

        if ($refund->user) {
            $this->lifetimeShopping->syncForUser($refund->user, $order);
        }

        AuditLog::create([
            'user_id' => $actorId,
            'action' => 'refund_completed',
            'entity' => 'Refund',
            'entity_id' => $refund->id,
            'new_values' => [
                'refund_number' => $refund->refund_number,
                'amount' => (float) $refund->amount,
                'method' => $refund->refund_method,
            ],
            'ip_address' => request()?->ip(),
        ]);
    }
}
