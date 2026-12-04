<?php

namespace App\Models;

use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Offer extends Model
{
    use HasFactory;

    public const AUDIENCE_ALL = 'ALL';
    public const AUDIENCE_NEW_USERS = 'NEW_USERS';
    public const AUDIENCE_CUSTOMERS = 'CUSTOMERS';
    public const AUDIENCE_RETAILERS = 'RETAILERS';

    public const SCOPE_ALL_PRODUCTS = 'ALL_PRODUCTS';
    public const SCOPE_CATEGORY = 'CATEGORY';

    protected $guarded = ['id'];

    protected $casts = [
        'value' => 'decimal:2',
        'min_order_amount' => 'decimal:2',
        'max_discount_amount' => 'decimal:2',
        'category_id' => 'integer',
        'starts_at' => 'datetime',
        'expires_at' => 'datetime',
        'is_active' => 'boolean',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function isActiveNow(): bool
    {
        if (!$this->is_active) {
            return false;
        }

        if ($this->starts_at && $this->starts_at->isFuture()) {
            return false;
        }

        if ($this->expires_at && $this->expires_at->isPast()) {
            return false;
        }

        return true;
    }

    public function appliesToUser(?User $user): bool
    {
        return match ($this->audience) {
            self::AUDIENCE_NEW_USERS => $user !== null
                && Order::where('user_id', $user->id)
                    ->where('status', '!=', OrderStatus::CANCELLED->value)
                    ->doesntExist(),
            self::AUDIENCE_CUSTOMERS => $user !== null && !$user->isRetailer(),
            self::AUDIENCE_RETAILERS => $user !== null && $user->isRetailer(),
            default => true,
        };
    }

    /**
     * @param  array<int|string, array<string, mixed>>  $cart
     * @param  array<int, int>  $variantCategoryMap  variant_id => category_id
     */
    public function eligibleSubtotal(array $cart, array $variantCategoryMap = []): float
    {
        if ($this->scope !== self::SCOPE_CATEGORY || !$this->category_id) {
            return round((float) collect($cart)->sum(fn ($item) => (float) $item['price'] * (int) $item['quantity']), 2);
        }

        $allowedCategoryIds = array_merge(
            [$this->category_id],
            $this->category ? $this->category->descendantIds() : []
        );

        $total = 0.0;
        foreach ($cart as $item) {
            $variantId = (int) ($item['id'] ?? 0);
            $categoryId = $variantCategoryMap[$variantId] ?? null;
            if ($categoryId && in_array((int) $categoryId, $allowedCategoryIds, true)) {
                $total += (float) $item['price'] * (int) $item['quantity'];
            }
        }

        return round($total, 2);
    }

    /**
     * @param  array<int|string, array<string, mixed>>  $cart
     * @param  array<int, int>  $variantCategoryMap
     */
    public function calculateDiscountForCart(array $cart, array $variantCategoryMap = []): float
    {
        if (!$this->isActiveNow()) {
            return 0.0;
        }

        $eligibleSubtotal = $this->eligibleSubtotal($cart, $variantCategoryMap);
        if ($eligibleSubtotal <= 0 || $eligibleSubtotal < (float) $this->min_order_amount) {
            return 0.0;
        }

        if ($this->type === 'FIXED') {
            $discount = (float) $this->value;
        } else {
            $discount = ($eligibleSubtotal * (float) $this->value) / 100;
            if ($this->max_discount_amount !== null) {
                $discount = min($discount, (float) $this->max_discount_amount);
            }
        }

        return round(min($discount, $eligibleSubtotal), 2);
    }

    /**
     * Find the highest-value applicable offer for the given cart and user.
     *
     * @param  array<int|string, array<string, mixed>>  $cart
     * @return array{offer: self, discount: float}|null
     */
    public static function bestApplicableOffer(array $cart, ?User $user = null): ?array
    {
        if (empty($cart)) {
            return null;
        }

        $offers = static::with('category')
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>=', now()))
            ->get();

        if ($offers->isEmpty()) {
            return null;
        }

        $variantIds = collect($cart)->pluck('id')->filter()->map(fn ($id) => (int) $id)->values();
        $variantCategoryMap = ProductVariant::with('product:id,category_id')
            ->whereIn('id', $variantIds)
            ->get()
            ->mapWithKeys(fn ($variant) => [$variant->id => (int) ($variant->product?->category_id ?? 0)])
            ->toArray();

        $bestOffer = null;
        $bestDiscount = 0.0;

        foreach ($offers as $offer) {
            if (!$offer->appliesToUser($user)) {
                continue;
            }

            $discount = $offer->calculateDiscountForCart($cart, $variantCategoryMap);
            if ($discount > $bestDiscount) {
                $bestDiscount = $discount;
                $bestOffer = $offer;
            }
        }

        if (!$bestOffer || $bestDiscount <= 0) {
            return null;
        }

        return [
            'offer' => $bestOffer,
            'discount' => $bestDiscount,
        ];
    }
}

