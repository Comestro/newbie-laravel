<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CoinSetting extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'coins_per_amount' => 'integer',
            'amount_step' => 'decimal:2',
            'cash_bonus_multiplier' => 'decimal:2',
            'milestone_amount' => 'decimal:2',
            'milestone_bonus_coins' => 'integer',
            'coin_value_in_inr' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public static function current(): self
    {
        $setting = static::query()->where('is_active', true)->latest('id')->first();

        if ($setting !== null) {
            return $setting;
        }

        return new static([
            'coins_per_amount' => 1,
            'amount_step' => 100.00,
            'cash_bonus_multiplier' => 1.00,
            'milestone_amount' => null,
            'milestone_bonus_coins' => 0,
            'coin_value_in_inr' => 1.00,
            'is_active' => true,
        ]);
    }

    /**
     * Calculate coins earned and bonus coins for a verified payment amount.
     *
     * @return array{earned: int, cash_bonus: int, milestone_bonus: int, total_bonus: int, total: int}
     */
    public function calculateForPayment(float $amount, PaymentMethod $method): array
    {
        if (! $this->is_active || $amount <= 0) {
            return [
                'earned' => 0,
                'cash_bonus' => 0,
                'milestone_bonus' => 0,
                'total_bonus' => 0,
                'total' => 0,
            ];
        }

        $amountStep = (float) $this->amount_step;
        $coinsPerAmount = (int) $this->coins_per_amount;

        $baseCoins = ($amountStep > 0 && $coinsPerAmount > 0)
            ? (int) (floor($amount / $amountStep) * $coinsPerAmount)
            : 0;

        $cashBonus = 0;
        $multiplier = (float) $this->cash_bonus_multiplier;
        if ($method->isCash() && $multiplier > 1.0 && $baseCoins > 0) {
            $multipliedTotal = (int) floor($baseCoins * $multiplier);
            $cashBonus = max(0, $multipliedTotal - $baseCoins);
        }

        $milestoneBonus = 0;
        $milestoneAmount = $this->milestone_amount !== null ? (float) $this->milestone_amount : 0.0;
        if ($milestoneAmount > 0 && $amount >= $milestoneAmount && (int) $this->milestone_bonus_coins > 0) {
            $milestoneBonus = (int) $this->milestone_bonus_coins;
        }

        $totalBonus = $cashBonus + $milestoneBonus;

        return [
            'earned' => $baseCoins,
            'cash_bonus' => $cashBonus,
            'milestone_bonus' => $milestoneBonus,
            'total_bonus' => $totalBonus,
            'total' => $baseCoins + $totalBonus,
        ];
    }
}
