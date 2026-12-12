<?php

namespace App\Http\Controllers\Admin;

use App\Actions\AdjustCoinsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AwardBonusCoinsRequest;
use App\Http\Requests\Admin\UpdateCoinSettingsRequest;
use App\Models\CoinSetting;
use App\Models\RetailerProfile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;

class AdminCoinController extends Controller
{
    public function updateSettings(UpdateCoinSettingsRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated): void {
            $setting = CoinSetting::query()->latest('id')->first();

            $payload = [
                'coins_per_amount' => (int) $validated['coins_per_amount'],
                'amount_step' => round((float) $validated['amount_step'], 2),
                'cash_bonus_multiplier' => round((float) $validated['cash_bonus_multiplier'], 2),
                'milestone_amount' => $validated['milestone_amount'] !== null && $validated['milestone_amount'] !== ''
                    ? round((float) $validated['milestone_amount'], 2)
                    : null,
                'milestone_bonus_coins' => (int) $validated['milestone_bonus_coins'],
                'coin_value_in_inr' => round((float) $validated['coin_value_in_inr'], 2),
                'is_active' => (bool) $validated['is_active'],
            ];

            if ($setting !== null) {
                $setting->update($payload);
            } else {
                CoinSetting::query()->create($payload);
            }
        });

        return back()->with('success', 'Coin incentive rules updated.');
    }

    public function awardBonus(AwardBonusCoinsRequest $request, AdjustCoinsAction $adjustCoinsAction): RedirectResponse
    {
        $validated = $request->validated();
        $profile = RetailerProfile::query()->findOrFail($validated['retailer_profile_id']);

        $tx = $adjustCoinsAction->awardBonus(
            retailerProfile: $profile,
            coins: (int) $validated['coins'],
            description: trim((string) $validated['description']),
            actor: $request->user(),
        );

        return back()->with(
            'success',
            "Issued +{$tx->coins} bonus coins to {$profile->shop_name}. New coin balance: {$tx->balance_after}."
        );
    }
}
