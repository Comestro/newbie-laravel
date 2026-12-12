<?php

namespace App\Http\Requests\Admin;

use App\Models\RetailerProfile;
use Illuminate\Foundation\Http\FormRequest;

class UpsertRetailerMoqRequest extends FormRequest
{
    public function authorize(): bool
    {
        $profile = $this->route('retailerProfile');
        if ($profile instanceof RetailerProfile) {
            return $this->user()?->can('manageMoqs', $profile) ?? false;
        }

        return $this->user()?->hasAdminPermission('retailers') ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'min_qty' => ['required', 'integer', 'min:1', 'max:100000'],
            'custom_price' => ['nullable', 'numeric', 'min:0', 'max:9999999.99'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'product_id.required' => 'Please choose a product.',
            'min_qty.required' => 'Minimum order quantity is required.',
            'min_qty.min' => 'Minimum order quantity must be at least 1.',
        ];
    }
}
