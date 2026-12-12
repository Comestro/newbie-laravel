<?php

namespace App\Actions;

use App\Enums\CoinTransactionType;
use App\Models\CoinTransaction;
use App\Models\Order;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdjustCoinsAction
{
    /**
     * Atomically issue manual bonus coins to a retailer.
     */
    public function awardBonus(
        RetailerProfile $retailerProfile,
        int $coins,
        string $description,
        ?User $actor = null,
    ): CoinTransaction {
        if ($coins <= 0) {
            throw ValidationException::withMessages([
                'coins' => 'Bonus coins must be a positive integer.',
            ]);
        }

        return DB::transaction(function () use ($retailerProfile, $coins, $description, $actor): CoinTransaction {
            $lockedProfile = RetailerProfile::query()
                ->whereKey($retailerProfile->id)
                ->lockForUpdate()
                ->firstOrFail();

            $newBalance = (int) $lockedProfile->coin_balance + $coins;
            $lockedProfile->coin_balance = $newBalance;
            $lockedProfile->save();

            return CoinTransaction::query()->create([
                'retailer_profile_id' => $lockedProfile->id,
                'user_id' => $lockedProfile->user_id,
                'type' => CoinTransactionType::Bonus,
                'coins' => $coins,
                'balance_after' => $newBalance,
                'description' => $description,
                'created_by' => $actor?->id,
            ]);
        });
    }

    /**
     * Atomically redeem coins from a retailer's coin balance.
     */
    public function redeem(
        RetailerProfile $retailerProfile,
        int $coins,
        string $description,
        ?User $actor = null,
        ?Order $order = null,
    ): CoinTransaction {
        if ($coins <= 0) {
            throw ValidationException::withMessages([
                'coins' => 'Coins to redeem must be a positive integer.',
            ]);
        }

        return DB::transaction(function () use ($retailerProfile, $coins, $description, $actor, $order): CoinTransaction {
            $lockedProfile = RetailerProfile::query()
                ->whereKey($retailerProfile->id)
                ->lockForUpdate()
                ->firstOrFail();

            $currentBalance = (int) $lockedProfile->coin_balance;
            if ($currentBalance < $coins) {
                throw ValidationException::withMessages([
                    'coins' => "Insufficient coin balance. Available: {$currentBalance}.",
                ]);
            }

            $newBalance = $currentBalance - $coins;
            $lockedProfile->coin_balance = $newBalance;
            $lockedProfile->save();

            return CoinTransaction::query()->create([
                'retailer_profile_id' => $lockedProfile->id,
                'user_id' => $lockedProfile->user_id,
                'order_id' => $order?->id,
                'type' => CoinTransactionType::Redeemed,
                'coins' => -$coins,
                'balance_after' => $newBalance,
                'description' => $description,
                'created_by' => $actor?->id,
            ]);
        });
    }
}
