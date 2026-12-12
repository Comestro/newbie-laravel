<?php

namespace App\Http\Requests\Admin;

use App\Models\RetailerProfile;
use Illuminate\Foundation\Http\FormRequest;

class AwardBonusCoinsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $profileId = $this->input('retailer_profile_id');
        if ($profileId) {
            $profile = RetailerProfile::query()->find($profileId);
            if ($profile !== null) {
                return $this->user()?->can('adjustCoins', $profile) ?? false;
            }
        }

        return $this->user()?->hasAdminPermission('retailers')
            || $this->user()?->hasAdminPermission('products');
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'retailer_profile_id' => ['required', 'integer', 'exists:retailer_profiles,id'],
            'coins' => ['required', 'integer', 'min:1', 'max:100000'],
            'description' => ['required', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'retailer_profile_id.required' => 'Please select a retailer.',
            'coins.required' => 'Enter the number of bonus coins.',
            'coins.min' => 'Bonus coins must be at least 1.',
            'description.required' => 'Provide a short reason for issuing bonus coins.',
        ];
    }
}
