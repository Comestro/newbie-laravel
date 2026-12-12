<?php

namespace App\Http\Requests\Admin;

use App\Models\CoinSetting;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCoinSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('update', CoinSetting::current()) ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'coins_per_amount' => ['required', 'integer', 'min:0', 'max:10000'],
            'amount_step' => ['required', 'numeric', 'min:1', 'max:1000000'],
            'cash_bonus_multiplier' => ['required', 'numeric', 'min:1', 'max:10'],
            'milestone_amount' => ['nullable', 'numeric', 'min:0', 'max:10000000'],
            'milestone_bonus_coins' => ['required', 'integer', 'min:0', 'max:100000'],
            'coin_value_in_inr' => ['required', 'numeric', 'min:0.01', 'max:1000'],
            'is_active' => ['required', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'amount_step.min' => 'Amount step must be at least ₹1.',
            'cash_bonus_multiplier.min' => 'Cash bonus multiplier must be at least 1.00x.',
        ];
    }
}
