<?php

namespace App\Http\Requests\Retailer;

use App\Models\Product;
use App\Models\RetailerProductMoq;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreRetailerOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isRetailer() ?? false;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => 'Select at least one product before placing your order.',
            'items.min' => 'Select at least one product before placing your order.',
            'items.*.quantity.min' => 'Order quantity must be at least 1.',
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $user = $this->user()?->loadMissing('retailerProfile');
            $profile = $user?->retailerProfile;

            if ($profile === null) {
                $validator->errors()->add('retailer', 'Retailer profile not found.');

                return;
            }

            if (! $user->isKycApproved()) {
                $validator->errors()->add('retailer', 'Your KYC verification must be approved before placing wholesale orders.');

                return;
            }

            $items = $this->input('items', []);
            if (! is_array($items) || empty($items)) {
                return;
            }

            $productIds = collect($items)->pluck('product_id')->filter()->unique()->values()->all();
            $products = Product::query()->whereIn('id', $productIds)->get()->keyBy('id');
            $moqs = RetailerProductMoq::query()
                ->where('retailer_profile_id', $profile->id)
                ->whereIn('product_id', $productIds)
                ->get()
                ->keyBy('product_id');

            foreach ($items as $index => $line) {
                $product = $products->get((int) ($line['product_id'] ?? 0));
                if ($product === null || ! $product->is_active) {
                    $validator->errors()->add("items.{$index}.product_id", 'Selected product is inactive or unavailable.');

                    continue;
                }

                $minQty = max(1, (int) ($moqs->get($product->id)?->min_qty ?? $product->default_min_qty ?? 1));
                $qty = (int) ($line['quantity'] ?? 0);

                if ($qty < $minQty) {
                    $validator->errors()->add(
                        "items.{$index}.quantity",
                        "Minimum order quantity for {$product->name} is {$minQty} {$product->unit}."
                    );
                }
            }
        });
    }
}
