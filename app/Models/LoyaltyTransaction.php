<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoyaltyTransaction extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'points' => 'integer',
        'amount' => 'decimal:2',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function loyaltyLevel(): BelongsTo
    {
        return $this->belongsTo(LoyaltyLevel::class);
    }

    public function loyaltyMilestone(): BelongsTo
    {
        return $this->belongsTo(LoyaltyMilestone::class);
    }

    /**
     * Deduct redeemed points and record pending earned points for an order.
     */
    public static function applyOrderLoyalty(
        User $lockedUser,
        int $orderId,
        string $orderNumber,
        int $pointsUsed,
        float $pointsDiscount,
        float $payableTotal
    ): int {
        if ($pointsUsed > 0) {
            $lockedUser->decrement('loyalty_points', $pointsUsed);

            static::create([
                'user_id' => $lockedUser->id,
                'type' => 'ORDER_REDEEM',
                'points' => -$pointsUsed,
                'amount' => $pointsDiscount,
                'description' => "Redeemed on Order #{$orderNumber}",
                'order_id' => $orderId,
            ]);
        }

        return static::recordPendingOrderEarn($lockedUser->id, $orderId, $orderNumber, $payableTotal);
    }

    /**
     * Record pending loyalty points earned on an order (credited on delivery).
     */
    public static function recordPendingOrderEarn(int $userId, int $orderId, string $orderNumber, float $payableTotal): int
    {
        $loyaltyConfig = Setting::getLoyaltyConfig();
        if (!($loyaltyConfig['earn_points_on_order'] ?? false) || (int) ($loyaltyConfig['points_per_100_rupees'] ?? 0) <= 0 || $payableTotal < 100) {
            return 0;
        }

        $earnedPoints = intdiv((int) floor($payableTotal), 100) * (int) $loyaltyConfig['points_per_100_rupees'];
        if ($earnedPoints <= 0) {
            return 0;
        }

        static::create([
            'user_id' => $userId,
            'type' => 'ORDER_EARN_PENDING',
            'points' => $earnedPoints,
            'amount' => $payableTotal,
            'description' => "Earned on Order #{$orderNumber}",
            'order_id' => $orderId,
        ]);

        return $earnedPoints;
    }

    /**
     * Reverse pending/earned loyalty points and refund redeemed points on order cancellation.
     */
    public static function refundOrderLoyalty(User $user, int $orderId, string $orderNumber): void
    {
        static::where('order_id', $orderId)
            ->where('type', 'ORDER_EARN_PENDING')
            ->delete();

        $earnedPoints = (int) static::where('order_id', $orderId)
            ->where('type', 'ORDER_EARN')
            ->sum('points');

        if ($earnedPoints > 0 && !static::where('order_id', $orderId)->where('type', 'ORDER_EARN_REVERSAL')->exists()) {
            $deduct = min((int) $user->loyalty_points, $earnedPoints);
            if ($deduct > 0) {
                $user->decrement('loyalty_points', $deduct);
            }
            static::create([
                'user_id' => $user->id,
                'type' => 'ORDER_EARN_REVERSAL',
                'points' => -$deduct,
                'amount' => 0,
                'description' => "Reversed earned points on cancelled Order #{$orderNumber}",
                'order_id' => $orderId,
            ]);
        }

        $redeemedPoints = (int) abs((int) static::where('order_id', $orderId)
            ->where('type', 'ORDER_REDEEM')
            ->sum('points'));

        if ($redeemedPoints > 0 && !static::where('order_id', $orderId)->where('type', 'ORDER_REFUND')->exists()) {
            $user->increment('loyalty_points', $redeemedPoints);
            static::create([
                'user_id' => $user->id,
                'type' => 'ORDER_REFUND',
                'points' => $redeemedPoints,
                'amount' => 0,
                'description' => "Refunded redeemed points on cancelled Order #{$orderNumber}",
                'order_id' => $orderId,
            ]);
        }
    }
}

