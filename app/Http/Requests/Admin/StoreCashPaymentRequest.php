<?php

namespace App\Http\Requests\Admin;

use App\Enums\PaymentMethod;
use App\Models\RetailerProfile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCashPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        $profileId = $this->input('retailer_profile_id');
        if ($profileId) {
            $profile = RetailerProfile::query()->find($profileId);
            if ($profile !== null) {
                return $this->user()?->can('recordPayment', $profile) ?? false;
            }
        }

        return $this->user()?->hasAdminPermission('retailers')
            || $this->user()?->hasAdminPermission('orders');
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'retailer_profile_id' => ['required', 'integer', 'exists:retailer_profiles,id'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:99999999.99'],
            'method' => ['nullable', Rule::in([
                PaymentMethod::CASH->value,
                PaymentMethod::UPI->value,
                PaymentMethod::BANK_TRANSFER->value,
                PaymentMethod::CARD->value,
                PaymentMethod::ONLINE->value,
            ])],
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
            'reference_number' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'retailer_profile_id.required' => 'Please select a retailer.',
            'retailer_profile_id.exists' => 'Selected retailer profile was not found.',
            'amount.required' => 'Enter the payment amount received.',
            'amount.min' => 'Payment amount must be greater than ₹0.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (! $this->filled('method')) {
            $this->merge(['method' => PaymentMethod::CASH->value]);
        }
    }
}
