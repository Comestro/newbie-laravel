<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Cart extends Model
{
    protected $fillable = ['user_id'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    /**
     * Return cart items formatted as [variant_id => [...]] for both guests (session) and logged-in users (DB).
     */
    public static function getFormattedCart(?User $user): array
    {
        if (! $user) {
            return session('cart', []);
        }

        $cart = $user->cart()->with(['items.variant.product'])->first();
        if (! $cart || $cart->items->isEmpty()) {
            return session('cart', []);
        }

        $isRetailer = $user->isRetailer();
        $formatted = [];

        foreach ($cart->items as $item) {
            $variant = $item->variant;
            $product = $variant?->product;
            if (! $variant || ! $product) {
                continue;
            }

            $price = $isRetailer && $variant->bulk_price !== null
                ? (float) $variant->bulk_price
                : (float) $variant->retail_price;

            $formatted[$variant->id] = [
                'id' => $variant->id,
                'product_id' => $product->id,
                'name' => $product->name.' - '.$variant->variant_name,
                'price' => $price,
                'mrp' => $variant->mrp !== null ? (float) $variant->mrp : null,
                'unit_size' => $variant->unit_size,
                'image_url' => $variant->image_url,
                'quantity' => (int) $item->quantity,
                'stock' => (int) $variant->stock,
                'brand' => $product->brand,
                'min_bulk_qty' => max(1, (int) ($variant->min_bulk_qty ?? 1)),
            ];
        }

        return $formatted;
    }

    public static function clearFor(?User $user): void
    {
        session()->forget('cart');

        if ($user) {
            $user->cart?->items()->delete();
        }
    }

    public static function mergeSessionCartFor(User $user): void
    {
        $sessionCart = (array) session()->pull('cart', []);
        if (empty($sessionCart)) {
            return;
        }

        $cart = static::firstOrCreate(['user_id' => $user->id]);
        $variants = ProductVariant::with('product')
            ->whereIn('id', array_keys($sessionCart))
            ->get()
            ->keyBy('id');

        $isRetailer = $user->isRetailer();

        foreach ($sessionCart as $variantId => $entry) {
            $variant = $variants->get((int) $variantId);
            if (! $variant || ! $variant->product || (int) $variant->stock <= 0) {
                continue;
            }

            $qty = max(1, (int) ($entry['quantity'] ?? 1));
            $existing = $cart->items()->where('product_variant_id', $variant->id)->first();
            $combined = ($existing?->quantity ?? 0) + $qty;

            if ($isRetailer) {
                $minBulk = max(1, (int) ($variant->min_bulk_qty ?? 1));
                if ($combined < $minBulk) {
                    $combined = $minBulk;
                }
            }

            $finalQty = min((int) $variant->stock, $combined);

            if ($finalQty > 0) {
                $cart->items()->updateOrCreate(
                    ['product_variant_id' => $variant->id],
                    [
                        'product_id' => $variant->product_id,
                        'quantity' => $finalQty,
                    ]
                );
            }
        }
    }
}
