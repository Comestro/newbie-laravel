<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\LoyaltyLevel;
use App\Models\LoyaltyMilestone;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\Setting;
use App\Models\User;
use App\Models\UserLoyaltyLevelHistory;
use App\Models\UserLoyaltyMilestone;
use Illuminate\Support\Facades\DB;

class LifetimeShoppingService
{
    public function isOrderEligible(Order $order, ?User $owner = null): bool
    {
        $user = $owner ?: $order->user;
        if (!$user || !in_array($user->role, [UserRole::USER, UserRole::RETAILER], true)) {
            return false;
        }

        if ($order->status !== OrderStatus::DELIVERED) {
            return false;
        }

        if (in_array($order->payment_status, [PaymentStatus::FAILED, PaymentStatus::REFUNDED], true)) {
            return false;
        }

        if ($order->payment_method === PaymentMethod::ONLINE && $order->payment_status !== PaymentStatus::PAID) {
            return false;
        }

        return true;
    }

    public function orderEligibleMerchandiseAmount(Order $order, ?User $owner = null): float
    {
        if (!$this->isOrderEligible($order, $owner)) {
            return 0.0;
        }

        $net = (float) $order->subtotal
            - (float) ($order->coupon_discount ?? 0)
            - (float) ($order->offer_discount ?? 0)
            - (float) ($order->refunded_amount ?? 0);

        return max(0.0, round($net, 2));
    }

    public function calculateLifetimeSpending(User $user): float
    {
        if (!in_array($user->role, [UserRole::USER, UserRole::RETAILER], true)) {
            return 0.0;
        }

        $orders = Order::query()
            ->where('user_id', $user->id)
            ->where('status', OrderStatus::DELIVERED->value)
            ->whereNotIn('payment_status', [PaymentStatus::FAILED->value, PaymentStatus::REFUNDED->value])
            ->get([
                'id',
                'user_id',
                'subtotal',
                'coupon_discount',
                'offer_discount',
                'refunded_amount',
                'status',
                'payment_status',
                'payment_method',
            ]);

        $total = 0.0;
        foreach ($orders as $order) {
            $total += $this->orderEligibleMerchandiseAmount($order, $user);
        }

        return round($total, 2);
    }

    /**
     * Reconcile lifetime spending, shopping level, level-up rewards, and milestone rewards idempotently.
     *
     * @return array{lifetime_spending: float, current_level: ?LoyaltyLevel}
     */
    public function syncForUser(User $user, ?Order $triggerOrder = null): array
    {
        return DB::transaction(function () use ($user, $triggerOrder) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            if (!in_array($lockedUser->role, [UserRole::USER, UserRole::RETAILER], true)) {
                return [
                    'lifetime_spending' => 0.0,
                    'current_level' => null,
                ];
            }

            $lifetimeSpending = $this->calculateLifetimeSpending($lockedUser);
            $config = Setting::getLoyaltyConfig();
            $levelsEnabled = (bool) ($config['shopping_levels_enabled'] ?? true);
            $levelRewardsEnabled = (bool) ($config['level_up_rewards_enabled'] ?? true);
            $milestoneRewardsEnabled = (bool) ($config['milestone_rewards_enabled'] ?? true);

            $highestLevel = null;

            if ($levelsEnabled) {
                $activeLevels = LoyaltyLevel::active()->ordered()->get();
                $reachedLevels = $activeLevels->filter(
                    fn (LoyaltyLevel $level) => (float) $level->minimum_lifetime_spending <= $lifetimeSpending
                );
                $highestLevel = $reachedLevels->last();

                $lockedUser->current_loyalty_level_id = $highestLevel?->id;
                $lockedUser->lifetime_eligible_spending = $lifetimeSpending;
                $lockedUser->save();

                foreach ($reachedLevels as $level) {
                    $existingHistory = UserLoyaltyLevelHistory::where('user_id', $lockedUser->id)
                        ->where('loyalty_level_id', $level->id)
                        ->where('reward_reversed', false)
                        ->first();

                    $alreadyRewarded = UserLoyaltyLevelHistory::where('user_id', $lockedUser->id)
                        ->where('loyalty_level_id', $level->id)
                        ->where('reward_issued', true)
                        ->exists()
                        || LoyaltyTransaction::where('reward_reference', "level_up:{$lockedUser->id}:{$level->id}")->exists();

                    $shouldAward = $levelRewardsEnabled
                        && $level->reward_enabled
                        && (int) $level->reward_points > 0
                        && !$alreadyRewarded;

                    if (!$existingHistory) {
                        $existingHistory = UserLoyaltyLevelHistory::create([
                            'user_id' => $lockedUser->id,
                            'loyalty_level_id' => $level->id,
                            'qualifying_order_id' => $triggerOrder?->id,
                            'lifetime_spending_at_upgrade' => $lifetimeSpending,
                            'reward_points_awarded' => $shouldAward ? (int) $level->reward_points : 0,
                            'reward_issued' => $shouldAward,
                            'reward_reversed' => false,
                        ]);
                    } elseif ($shouldAward) {
                        $existingHistory->update([
                            'reward_points_awarded' => (int) $level->reward_points,
                            'reward_issued' => true,
                        ]);
                    }

                    if ($shouldAward) {
                        $points = (int) $level->reward_points;
                        $lockedUser->increment('loyalty_points', $points);
                        LoyaltyTransaction::create([
                            'user_id' => $lockedUser->id,
                            'type' => 'LEVEL_UP_REWARD',
                            'points' => $points,
                            'amount' => $lifetimeSpending,
                            'description' => "Level-up reward: {$level->name}",
                            'order_id' => $triggerOrder?->id,
                            'loyalty_level_id' => $level->id,
                            'reward_reference' => "level_up:{$lockedUser->id}:{$level->id}",
                        ]);
                    }
                }

                // Reverse level rewards for any previously issued level whose threshold is no longer met
                $unreversedHistories = UserLoyaltyLevelHistory::with('level')
                    ->where('user_id', $lockedUser->id)
                    ->where('reward_issued', true)
                    ->where('reward_reversed', false)
                    ->get();

                foreach ($unreversedHistories as $history) {
                    $level = $history->level;
                    if ($level && (float) $level->minimum_lifetime_spending > $lifetimeSpending) {
                        $history->update(['reward_reversed' => true]);

                        $awarded = (int) $history->reward_points_awarded;
                        $ref = "level_rev:{$lockedUser->id}:{$level->id}:{$history->id}";

                        if ($awarded > 0 && !LoyaltyTransaction::where('reward_reference', $ref)->exists()) {
                            $lockedUser->refresh();
                            $deduct = min($awarded, max(0, (int) $lockedUser->loyalty_points));
                            if ($deduct > 0) {
                                $lockedUser->decrement('loyalty_points', $deduct);
                            }

                            LoyaltyTransaction::create([
                                'user_id' => $lockedUser->id,
                                'type' => 'LEVEL_REWARD_REVERSAL',
                                'points' => -$deduct,
                                'amount' => $lifetimeSpending,
                                'description' => "Reversed level-up reward: {$level->name}",
                                'order_id' => $triggerOrder?->id,
                                'loyalty_level_id' => $level->id,
                                'reward_reference' => $ref,
                            ]);
                        }
                    }
                }
            } else {
                $lockedUser->lifetime_eligible_spending = $lifetimeSpending;
                $lockedUser->save();
            }

            // Milestones (independent of levels)
            $activeMilestones = LoyaltyMilestone::active()->ordered()->get();

            foreach ($activeMilestones as $milestone) {
                if ((float) $milestone->spending_threshold <= $lifetimeSpending) {
                    $existingMilestone = UserLoyaltyMilestone::where('user_id', $lockedUser->id)
                        ->where('loyalty_milestone_id', $milestone->id)
                        ->first();

                    if (!$existingMilestone) {
                        $ref = "milestone:{$lockedUser->id}:{$milestone->id}";
                        $alreadyCredited = LoyaltyTransaction::where('reward_reference', $ref)->exists();
                        $awardPoints = ($milestoneRewardsEnabled && (int) $milestone->reward_points > 0 && !$alreadyCredited)
                            ? (int) $milestone->reward_points
                            : 0;

                        UserLoyaltyMilestone::create([
                            'user_id' => $lockedUser->id,
                            'loyalty_milestone_id' => $milestone->id,
                            'qualifying_order_id' => $triggerOrder?->id,
                            'lifetime_spending_at_achievement' => $lifetimeSpending,
                            'reward_points_awarded' => $awardPoints,
                            'reward_reversed' => false,
                        ]);

                        if ($awardPoints > 0) {
                            $lockedUser->increment('loyalty_points', $awardPoints);
                            LoyaltyTransaction::create([
                                'user_id' => $lockedUser->id,
                                'type' => 'MILESTONE_REWARD',
                                'points' => $awardPoints,
                                'amount' => $lifetimeSpending,
                                'description' => "Milestone reward: {$milestone->name}",
                                'order_id' => $triggerOrder?->id,
                                'loyalty_milestone_id' => $milestone->id,
                                'reward_reference' => $ref,
                            ]);
                        }
                    }
                }
            }

            // Reverse milestone rewards if lifetime spending drops below threshold after refund/cancellation
            $unreversedMilestones = UserLoyaltyMilestone::with('milestone')
                ->where('user_id', $lockedUser->id)
                ->where('reward_reversed', false)
                ->where('reward_points_awarded', '>', 0)
                ->get();

            foreach ($unreversedMilestones as $achievement) {
                $milestone = $achievement->milestone;
                if ($milestone && (float) $milestone->spending_threshold > $lifetimeSpending) {
                    $achievement->update(['reward_reversed' => true]);

                    $ref = "milestone_rev:{$lockedUser->id}:{$milestone->id}:{$achievement->id}";
                    if (!LoyaltyTransaction::where('reward_reference', $ref)->exists()) {
                        $lockedUser->refresh();
                        $deduct = min((int) $achievement->reward_points_awarded, max(0, (int) $lockedUser->loyalty_points));
                        if ($deduct > 0) {
                            $lockedUser->decrement('loyalty_points', $deduct);
                        }

                        LoyaltyTransaction::create([
                            'user_id' => $lockedUser->id,
                            'type' => 'MILESTONE_REWARD_REVERSAL',
                            'points' => -$deduct,
                            'amount' => $lifetimeSpending,
                            'description' => "Reversed milestone reward: {$milestone->name}",
                            'order_id' => $triggerOrder?->id,
                            'loyalty_milestone_id' => $milestone->id,
                            'reward_reference' => $ref,
                        ]);
                    }
                }
            }

            return [
                'lifetime_spending' => $lifetimeSpending,
                'current_level' => $highestLevel,
            ];
        });
    }

    /**
     * Reconcile current_loyalty_level_id for all customer users after admin level changes.
     */
    public function reconcileCustomerLevels(): void
    {
        $activeLevels = LoyaltyLevel::active()->ordered()->get();

        User::query()
            ->whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->select(['id', 'lifetime_eligible_spending', 'current_loyalty_level_id'])
            ->chunkById(200, function ($users) use ($activeLevels) {
                foreach ($users as $customer) {
                    $spending = (float) $customer->lifetime_eligible_spending;
                    $qualified = $activeLevels->filter(
                        fn (LoyaltyLevel $level) => (float) $level->minimum_lifetime_spending <= $spending
                    )->last();

                    if ($customer->current_loyalty_level_id !== $qualified?->id) {
                        User::where('id', $customer->id)->update([
                            'current_loyalty_level_id' => $qualified?->id,
                        ]);
                    }
                }
            });
    }

    /**
     * Build complete progress payload for Customer Dashboard & Admin Customer Progress view.
     *
     * @return array<string, mixed>
     */
    public function getUserProgress(User $user): array
    {
        $config = Setting::getLoyaltyConfig();
        $lifetimeSpending = $this->calculateLifetimeSpending($user);
        $levels = LoyaltyLevel::active()->ordered()->get();
        $milestones = LoyaltyMilestone::active()->ordered()->get();

        $currentLevel = $levels->filter(
            fn (LoyaltyLevel $level) => (float) $level->minimum_lifetime_spending <= $lifetimeSpending
        )->last();

        $nextLevel = $levels->first(
            fn (LoyaltyLevel $level) => (float) $level->minimum_lifetime_spending > $lifetimeSpending
        );

        $amountToNextLevel = $nextLevel
            ? max(0.0, round((float) $nextLevel->minimum_lifetime_spending - $lifetimeSpending, 2))
            : 0.0;

        $progressPercent = 100;
        if ($nextLevel) {
            $floor = $currentLevel ? (float) $currentLevel->minimum_lifetime_spending : 0.0;
            $span = max(1.0, (float) $nextLevel->minimum_lifetime_spending - $floor);
            $progressPercent = (int) min(100, max(0, round((($lifetimeSpending - $floor) / $span) * 100)));
        }

        $achievedMilestoneIds = UserLoyaltyMilestone::where('user_id', $user->id)
            ->where('reward_reversed', false)
            ->pluck('loyalty_milestone_id')
            ->all();

        $achievements = UserLoyaltyMilestone::with(['milestone', 'qualifyingOrder:id,order_number'])
            ->where('user_id', $user->id)
            ->latest()
            ->get();

        $levelHistories = UserLoyaltyLevelHistory::with(['level', 'qualifyingOrder:id,order_number'])
            ->where('user_id', $user->id)
            ->latest()
            ->get();

        $upcomingMilestones = $milestones
            ->reject(fn (LoyaltyMilestone $m) => in_array($m->id, $achievedMilestoneIds, true))
            ->values();

        $levelUpPointsEarned = (int) LoyaltyTransaction::where('user_id', $user->id)
            ->whereIn('type', ['LEVEL_UP_REWARD', 'LEVEL_REWARD_REVERSAL'])
            ->sum('points');

        return [
            'levels_enabled' => (bool) ($config['shopping_levels_enabled'] ?? true),
            'level_rewards_enabled' => (bool) ($config['level_up_rewards_enabled'] ?? true),
            'milestone_rewards_enabled' => (bool) ($config['milestone_rewards_enabled'] ?? true),
            'lifetime_spending' => $lifetimeSpending,
            'level_up_points_earned' => max(0, $levelUpPointsEarned),
            'current_level' => $currentLevel,
            'next_level' => $nextLevel,
            'amount_to_next_level' => $amountToNextLevel,
            'progress_percent' => $progressPercent,
            'levels' => $levels,
            'level_histories' => $levelHistories,
            'achieved_milestones' => $achievements,
            'upcoming_milestones' => $upcomingMilestones,
        ];
    }
}

