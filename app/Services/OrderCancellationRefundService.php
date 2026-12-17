<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\RefundDestination;
use App\Enums\RefundStatus;
use App\Models\AuditLog;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\OrderUpdatedNotification;
use App\Notifications\PayLaterNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderCancellationRefundService
{
    public function __construct(
        private PayLaterService $payLater,
        private LifetimeShoppingService $lifetimeShopping,
    ) {}

    /**
     * Build server-authoritative refund & loyalty preview for an order cancellation.
     */
    public function buildCancellationPreview(Order $order): array
    {
        $order->loadMissing(['user', 'payments', 'refunds']);
        $user = $order->user;

        $paymentMethod = $order->payment_method instanceof PaymentMethod
            ? $order->payment_method
            : (PaymentMethod::tryFrom((string) $order->payment_method) ?? PaymentMethod::COD);

        $paymentStatus = $order->payment_status instanceof PaymentStatus
            ? $order->payment_status
            : (PaymentStatus::tryFrom((string) $order->payment_status) ?? PaymentStatus::PENDING);

        $orderTotalPaise = PayLaterService::toPaise($order->total_amount);
        $actualPaidPaise = $this->resolveActualPaidPaise($order, $paymentMethod, $paymentStatus, $orderTotalPaise);

        $previouslyRefundedPaise = max(
            PayLaterService::toPaise(
                $order->refunds
                    ->where('status', RefundStatus::COMPLETED)
                    ->where('refund_destination', '!=', RefundDestination::PAY_LATER_REVERSAL)
                    ->sum('amount')
            ),
            PayLaterService::toPaise($order->refunded_amount ?? 0)
        );

        $refundablePaise = $paymentMethod === PaymentMethod::PAY_LATER
            ? 0
            : max(0, $actualPaidPaise - $previouslyRefundedPaise);

        $payLaterReversiblePaise = $paymentMethod === PaymentMethod::PAY_LATER
            ? $this->payLater->getNetPostedPurchasePaise($order->id)
            : 0;

        $originalPointsUsed = (int) ($order->points_used ?? 0);
        if ($originalPointsUsed <= 0) {
            $originalPointsUsed = (int) abs((int) LoyaltyTransaction::where('order_id', $order->id)
                ->where('type', 'ORDER_REDEEM')
                ->sum('points'));
        }

        $loyaltyConfig = Setting::getLoyaltyConfig();
        $conversionRate = max(1, (int) ($loyaltyConfig['points_per_rupee'] ?? 100));
        $convertedLoyaltyPoints = $refundablePaise > 0
            ? (int) round(($refundablePaise * $conversionRate) / 100)
            : 0;

        $payLaterEnabled = (bool) ($user?->pay_later_enabled ?? false);

        $availableDestinations = [];
        if ($paymentMethod === PaymentMethod::PAY_LATER) {
            $availableDestinations = [RefundDestination::PAY_LATER_REVERSAL->value];
        } elseif ($refundablePaise > 0) {
            if ($payLaterEnabled) {
                $availableDestinations[] = RefundDestination::PAY_LATER_CREDIT->value;
            }
            $availableDestinations[] = RefundDestination::LOYALTY_POINTS->value;
        }

        return [
            'order_id' => $order->id,
            'order_number' => $order->order_number,
            'payment_method' => $paymentMethod->value,
            'payment_status' => $paymentStatus->value,
            'order_total' => PayLaterService::toRupees($orderTotalPaise),
            'actual_paid' => PayLaterService::toRupees($actualPaidPaise),
            'previously_refunded' => PayLaterService::toRupees($previouslyRefundedPaise),
            'refundable_amount' => PayLaterService::toRupees($refundablePaise),
            'pay_later_reversible_amount' => PayLaterService::toRupees($payLaterReversiblePaise),
            'original_points_used' => $originalPointsUsed,
            'conversion_rate' => $conversionRate,
            'converted_loyalty_points' => $convertedLoyaltyPoints,
            'pay_later_enabled' => $payLaterEnabled,
            'available_destinations' => $availableDestinations,
            'is_already_cancelled' => $order->status === OrderStatus::CANCELLED,
        ];
    }

    /**
     * Atomically cancel an order, restore stock/loyalty, and process eligible refunds.
     */
    public function cancelOrderAndProcessRefund(
        Order $order,
        ?string $refundDestination,
        ?string $cancellationReason,
        int $actorId,
        ?string $ipAddress = null,
    ): array {
        $reason = trim((string) $cancellationReason);

        $result = DB::transaction(function () use ($order, $refundDestination, $reason, $actorId, $ipAddress) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->status === OrderStatus::CANCELLED) {
                return [
                    'order' => $lockedOrder->fresh(['refunds', 'payments']),
                    'refund' => $lockedOrder->latestRefund,
                    'already_cancelled' => true,
                    'preview' => $this->buildCancellationPreview($lockedOrder),
                ];
            }

            /** @var User|null $lockedUser */
            $lockedUser = $lockedOrder->user_id
                ? User::where('id', $lockedOrder->user_id)->lockForUpdate()->first()
                : null;

            $previousStatus = $lockedOrder->status;
            $preview = $this->buildCancellationPreview($lockedOrder);

            // 1. Restore inventory once
            $lockedOrder->loadMissing('items.variant');
            foreach ($lockedOrder->items as $item) {
                $item->variant?->increment('stock', $item->quantity);
            }

            // 2. Restore originally redeemed loyalty points & reverse earned/pending rewards
            $restoredPoints = $preview['original_points_used'];
            if ($lockedUser) {
                LoyaltyTransaction::refundOrderLoyalty($lockedUser, $lockedOrder->id, $lockedOrder->order_number);
            }

            $refund = null;
            $additionalLoyaltyPoints = 0;
            $payLaterDelta = 0.0;
            $destEnum = RefundDestination::NONE;

            // 3. Process payment-method-specific refund / reversal
            if ($lockedOrder->payment_method === PaymentMethod::PAY_LATER) {
                $destEnum = RefundDestination::PAY_LATER_REVERSAL;
                $reversiblePaise = PayLaterService::toPaise($preview['pay_later_reversible_amount']);
                $this->payLater->cancelPayLaterOrder($lockedOrder, $actorId);
                $payLaterDelta = PayLaterService::toRupees($reversiblePaise);

                if ($reversiblePaise > 0 || $restoredPoints > 0) {
                    $refund = $this->createRefundRecord(
                        order: $lockedOrder,
                        payment: null,
                        amount: $payLaterDelta,
                        destination: RefundDestination::PAY_LATER_REVERSAL,
                        method: 'PAY_LATER',
                        reason: $reason !== '' ? $reason : "Pay Later order #{$lockedOrder->order_number} cancelled",
                        actorId: $actorId,
                        restoredPoints: $restoredPoints,
                    );
                }
            } elseif (PayLaterService::toPaise($preview['refundable_amount']) > 0 && $refundDestination !== RefundDestination::NONE->value) {
                $refundablePaise = PayLaterService::toPaise($preview['refundable_amount']);
                $destEnum = RefundDestination::tryFrom((string) $refundDestination)
                    ?? throw new \InvalidArgumentException('Please select a valid refund destination.');

                if (! in_array($destEnum, [RefundDestination::PAY_LATER_CREDIT, RefundDestination::LOYALTY_POINTS], true)) {
                    throw new \InvalidArgumentException('Refund destination must be Pay Later Credit or Loyalty Points.');
                }

                if ($destEnum === RefundDestination::PAY_LATER_CREDIT) {
                    if (! $lockedUser || ! $lockedUser->pay_later_enabled) {
                        throw new \RuntimeException('Pay Later Credit is not available because Pay Later is disabled for this user.');
                    }
                }

                $verifiedPayment = $lockedOrder->payments()
                    ->where('status', PaymentStatus::PAID->value)
                    ->latest('id')
                    ->first();

                $refundAmount = PayLaterService::toRupees($refundablePaise);
                $conversionRate = $preview['conversion_rate'];

                if ($destEnum === RefundDestination::LOYALTY_POINTS) {
                    $additionalLoyaltyPoints = (int) round(($refundablePaise * $conversionRate) / 100);
                }

                $refund = $this->createRefundRecord(
                    order: $lockedOrder,
                    payment: $verifiedPayment,
                    amount: $refundAmount,
                    destination: $destEnum,
                    method: $destEnum->value,
                    reason: $reason !== '' ? $reason : "Order #{$lockedOrder->order_number} cancelled",
                    actorId: $actorId,
                    restoredPoints: $restoredPoints,
                    convertedPoints: $additionalLoyaltyPoints,
                    conversionRate: $destEnum === RefundDestination::LOYALTY_POINTS ? $conversionRate : null,
                );

                if ($destEnum === RefundDestination::PAY_LATER_CREDIT) {
                    $this->payLater->postOrderRefundCredit($lockedOrder, $refund, $actorId);
                    $payLaterDelta = $refundAmount;
                } else {
                    if ($lockedUser && $additionalLoyaltyPoints > 0) {
                        $lockedUser->increment('loyalty_points', $additionalLoyaltyPoints);
                        LoyaltyTransaction::create([
                            'user_id' => $lockedUser->id,
                            'type' => 'ORDER_REFUND_CREDIT',
                            'points' => $additionalLoyaltyPoints,
                            'amount' => $refundAmount,
                            'description' => "Refund for cancelled Order #{$lockedOrder->order_number} (₹".number_format($refundAmount, 2)." @ {$conversionRate} pts/₹)",
                            'order_id' => $lockedOrder->id,
                        ]);
                    }
                }

                $lockedOrder->update([
                    'refunded_amount' => $refundAmount,
                    'payment_status' => PaymentStatus::REFUNDED,
                ]);
            }

            $lockedOrder->update([
                'status' => OrderStatus::CANCELLED,
                'cancelled_at' => $lockedOrder->cancelled_at ?? now(),
                'admin_notes' => $reason !== ''
                    ? trim(($lockedOrder->admin_notes ? $lockedOrder->admin_notes."\n" : '')."Cancellation reason: {$reason}")
                    : $lockedOrder->admin_notes,
            ]);

            if ($lockedUser && $previousStatus === OrderStatus::DELIVERED) {
                $this->lifetimeShopping->syncForUser($lockedUser, $lockedOrder);
            }

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'order_cancelled_with_refund',
                'entity' => 'Order',
                'entity_id' => $lockedOrder->id,
                'old_values' => [
                    'status' => $previousStatus?->value,
                    'payment_status' => $preview['payment_status'],
                ],
                'new_values' => [
                    'status' => OrderStatus::CANCELLED->value,
                    'refund_destination' => $destEnum->value,
                    'refund_amount' => $refund ? (float) $refund->amount : 0.0,
                    'restored_loyalty_points' => $restoredPoints,
                    'converted_loyalty_points' => $additionalLoyaltyPoints,
                    'cancellation_reason' => $reason,
                ],
                'ip_address' => $ipAddress,
            ]);

            return [
                'order' => $lockedOrder->fresh(['refunds', 'payments']),
                'refund' => $refund?->fresh(),
                'user' => $lockedUser?->fresh(),
                'already_cancelled' => false,
                'previous_status' => $previousStatus?->value,
                'destination' => $destEnum,
                'restored_points' => $restoredPoints,
                'additional_loyalty_points' => $additionalLoyaltyPoints,
                'pay_later_delta' => $payLaterDelta,
            ];
        });

        if (! $result['already_cancelled'] && ! empty($result['user'])) {
            /** @var User $user */
            $user = $result['user'];
            /** @var Order $cancelledOrder */
            $cancelledOrder = $result['order'];
            /** @var Refund|null $refund */
            $refund = $result['refund'];
            $dest = $result['destination'];
            $restoredPoints = $result['restored_points'];
            $additionalPoints = $result['additional_loyalty_points'];
            $payLaterDelta = $result['pay_later_delta'];

            $previousStatusValue = $result['previous_status'] ?? OrderStatus::PENDING->value;

            DB::afterCommit(function () use ($user, $cancelledOrder, $refund, $dest, $restoredPoints, $additionalPoints, $payLaterDelta, $previousStatusValue) {
                $user->notifySafely(new OrderUpdatedNotification($cancelledOrder, 'status_changed', $previousStatusValue));

                if ($refund && $payLaterDelta > 0 && in_array($dest, [RefundDestination::PAY_LATER_CREDIT, RefundDestination::PAY_LATER_REVERSAL], true)) {
                    $newBal = $this->payLater->getBalance($user->id);
                    $user->notifySafely(new PayLaterNotification(
                        event: 'order_refund',
                        title: $dest === RefundDestination::PAY_LATER_REVERSAL ? 'Pay Later Credit Restored' : 'Refund Credited to Pay Later',
                        message: "Order #{$cancelledOrder->order_number} cancelled. ₹".number_format($payLaterDelta, 2).' credited to your Pay Later balance.'
                            .($restoredPoints > 0 ? " {$restoredPoints} loyalty pts restored." : ''),
                        amount: $payLaterDelta,
                        balanceAfter: $newBal,
                        url: '/pay-later',
                    ));
                } elseif ($refund && $dest === RefundDestination::LOYALTY_POINTS && $additionalPoints > 0) {
                    $user->notifySafely(new PayLaterNotification(
                        event: 'loyalty_refund',
                        title: 'Refund Credited to Loyalty Points',
                        message: "Order #{$cancelledOrder->order_number} cancelled. "
                            .number_format($additionalPoints).' loyalty points credited (₹'.number_format((float) $refund->amount, 2).').'
                            .($restoredPoints > 0 ? " {$restoredPoints} redeemed pts also restored." : ''),
                        amount: (float) $refund->amount,
                        url: '/loyalty',
                    ));
                }
            });
        }

        return $result;
    }

    private function resolveActualPaidPaise(
        Order $order,
        PaymentMethod $paymentMethod,
        PaymentStatus $paymentStatus,
        int $orderTotalPaise,
    ): int {
        if ($paymentMethod === PaymentMethod::PAY_LATER) {
            return 0;
        }

        $paidPaymentsPaise = PayLaterService::toPaise(
            $order->payments->where('status', PaymentStatus::PAID)->sum('amount')
        );

        if ($order->payments->isNotEmpty()) {
            return min($orderTotalPaise, max(0, $paidPaymentsPaise));
        }

        if ($paymentStatus === PaymentStatus::PAID) {
            $paidAmtPaise = PayLaterService::toPaise($order->paid_amount ?? 0);

            return min($orderTotalPaise, $paidAmtPaise > 0 ? $paidAmtPaise : $orderTotalPaise);
        }

        return 0;
    }

    private function createRefundRecord(
        Order $order,
        ?Payment $payment,
        float $amount,
        RefundDestination $destination,
        string $method,
        string $reason,
        int $actorId,
        int $restoredPoints = 0,
        int $convertedPoints = 0,
        ?int $conversionRate = null,
    ): Refund {
        $key = "order:{$order->id}:cancel_refund";
        if ($existing = Refund::where('idempotency_key', $key)->first()) {
            return $existing;
        }

        $refund = Refund::create([
            'user_id' => $order->user_id,
            'order_id' => $order->id,
            'payment_id' => $payment?->id,
            'refund_number' => 'TMP-RFD-'.Str::uuid(),
            'amount' => round($amount, 2),
            'converted_loyalty_points' => $convertedPoints,
            'restored_loyalty_points' => $restoredPoints,
            'conversion_rate' => $conversionRate,
            'refund_method' => $method,
            'refund_destination' => $destination,
            'status' => RefundStatus::COMPLETED,
            'idempotency_key' => $key,
            'reason' => $reason,
            'cancellation_reason' => $reason,
            'processed_by' => $actorId,
            'refunded_at' => now(),
        ]);

        $refund->update([
            'refund_number' => 'RFD-'.str_pad((string) $refund->id, 8, '0', STR_PAD_LEFT),
        ]);

        return $refund;
    }
}
