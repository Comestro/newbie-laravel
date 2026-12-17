<?php

namespace App\Services;

use App\Enums\PaymentStatus;
use App\Enums\RefundStatus;
use App\Models\AuditLog;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RefundService
{
    public function __construct(
        private PayLaterService $payLater,
        private RazorpayService $razorpay,
    ) {
    }

    public function getUserMaxRefundablePaise(int $userId): int
    {
        return max(0, $this->payLater->getBalanceInPaise($userId));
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
        $amountPaise = PayLaterService::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Refund amount must be greater than zero.');
        }

        $key = $idempotencyKey ?: ('refund:' . $userId . ':' . ($paymentId ?? 'paylater') . ':' . ($orderId ?? 'none') . ':' . Str::uuid());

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
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $userId)->lockForUpdate()->firstOrFail();

            if ($existing = Refund::where('idempotency_key', $key)->first()) {
                return $existing;
            }

            $maxRefundablePaise = $this->getUserMaxRefundablePaise($userId);
            if ($amountPaise > $maxRefundablePaise) {
                throw new \RuntimeException(
                    'Refund exceeds available excess credit balance (₹' . number_format(PayLaterService::toRupees($maxRefundablePaise), 2) . ').'
                );
            }

            $payment = null;
            if ($paymentId) {
                $payment = Payment::where('id', $paymentId)->lockForUpdate()->firstOrFail();
                if ((int) $payment->user_id !== $userId) {
                    throw new \RuntimeException('Payment does not belong to this user.');
                }
                if ($payment->status !== PaymentStatus::PAID) {
                    throw new \RuntimeException('Only paid payments can be refunded.');
                }

                $alreadyRefunded = PayLaterService::toPaise(
                    Refund::where('payment_id', $payment->id)
                        ->where('status', RefundStatus::COMPLETED->value)
                        ->sum('amount')
                );
                $paymentRemaining = max(0, PayLaterService::toPaise($payment->amount) - $alreadyRefunded);
                if ($amountPaise > $paymentRemaining) {
                    throw new \RuntimeException('Refund exceeds remaining refundable amount on the selected payment.');
                }
            }

            $gatewayRefundId = null;
            if ($completeImmediately && strtoupper($refundMethod) === 'RAZORPAY') {
                if (!$payment || !$payment->gateway_payment_id) {
                    throw new \RuntimeException('A Razorpay payment ID is required for gateway refunds.');
                }
                $gwResponse = $this->razorpay->createRefund(
                    $payment->gateway_payment_id,
                    PayLaterService::toRupees($amountPaise),
                    ['reason' => $reason, 'user_id' => $userId]
                );
                $gatewayRefundId = $gwResponse['id'] ?? null;
            }

            $status = $completeImmediately ? RefundStatus::COMPLETED : RefundStatus::PENDING;

            $refund = Refund::create([
                'user_id' => $userId,
                'order_id' => $orderId,
                'payment_id' => $paymentId,
                'refund_number' => 'TMP-RFD-' . Str::uuid(),
                'amount' => PayLaterService::toRupees($amountPaise),
                'refund_method' => strtoupper($refundMethod),
                'status' => $status,
                'gateway_refund_id' => $gatewayRefundId,
                'idempotency_key' => $key,
                'reason' => $reason,
                'processed_by' => $processedBy,
                'refunded_at' => $status === RefundStatus::COMPLETED ? now() : null,
            ]);

            $refund->update([
                'refund_number' => 'RFD-' . str_pad((string) $refund->id, 8, '0', STR_PAD_LEFT),
            ]);

            if ($status === RefundStatus::COMPLETED) {
                $this->payLater->postRefundDebit($refund, $processedBy);
            }

            AuditLog::create([
                'user_id' => $processedBy,
                'action' => 'pay_later_refund_' . strtolower($status->value),
                'entity' => 'Refund',
                'entity_id' => $refund->id,
                'new_values' => [
                    'target_user_id' => $userId,
                    'amount' => (float) $refund->amount,
                    'method' => $refund->refund_method,
                    'status' => $status->value,
                    'reason' => $reason,
                ],
                'ip_address' => request()?->ip(),
            ]);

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

            User::where('id', $locked->user_id)->lockForUpdate()->firstOrFail();

            $amountPaise = PayLaterService::toPaise($locked->amount);
            $maxRefundable = $this->getUserMaxRefundablePaise($locked->user_id);
            if ($amountPaise > $maxRefundable) {
                throw new \RuntimeException('Refund exceeds current available excess credit balance.');
            }

            $locked->update([
                'status' => RefundStatus::COMPLETED,
                'processed_by' => $actorId,
                'refunded_at' => now(),
            ]);

            $this->payLater->postRefundDebit($locked->fresh(), $actorId);

            return $locked->fresh();
        });
    }
}
