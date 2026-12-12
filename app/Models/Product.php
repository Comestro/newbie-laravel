<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class Product extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected $casts = [
        'details' => 'array',
        'price' => 'decimal:2',
        'default_min_qty' => 'integer',
        'is_active' => 'boolean',
    ];

    public function scopeActive($query)
    {
        return $query->where('status', 'active')->where('is_active', true);
    }

    public function getRouteKeyName()
    {
        return 'slug';
    }

    protected static function boot()
    {
        parent::boot();

        static::saving(function (Product $product): void {
            if (empty($product->slug)) {
                $product->slug = Str::slug($product->name);
            }

            if ($product->isDirty('is_active') && ! $product->isDirty('status')) {
                $product->status = $product->is_active ? 'active' : 'inactive';
            } elseif ($product->isDirty('status') && ! $product->isDirty('is_active')) {
                $product->is_active = $product->status === 'active';
            } elseif (! $product->exists) {
                $product->is_active = $product->attributes['is_active'] ?? (($product->attributes['status'] ?? 'active') === 'active');
                $product->status = $product->is_active ? 'active' : 'inactive';
            }
        });
    }

    public function retailerMoqs(): HasMany
    {
        return $this->hasMany(RetailerProductMoq::class);
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function effectiveMinQtyFor(?RetailerProfile $retailerProfile = null): int
    {
        if ($retailerProfile !== null) {
            $override = $this->relationLoaded('retailerMoqs')
                ? $this->retailerMoqs->firstWhere('retailer_profile_id', $retailerProfile->id)
                : $this->retailerMoqs()->where('retailer_profile_id', $retailerProfile->id)->first();

            if ($override !== null) {
                return max(1, (int) $override->min_qty);
            }
        }

        return max(1, (int) ($this->default_min_qty ?? 1));
    }

    public function effectivePriceFor(?RetailerProfile $retailerProfile = null): float
    {
        if ($retailerProfile !== null) {
            $override = $this->relationLoaded('retailerMoqs')
                ? $this->retailerMoqs->firstWhere('retailer_profile_id', $retailerProfile->id)
                : $this->retailerMoqs()->where('retailer_profile_id', $retailerProfile->id)->first();

            if ($override !== null && $override->custom_price !== null) {
                return (float) $override->custom_price;
            }
        }

        return (float) ($this->price ?? 0);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function primaryImage(): HasOne
    {
        return $this->hasOne(ProductImage::class)->where('is_primary', true);
    }

    public static function posCatalog(): Collection
    {
        return static::query()
            ->active()
            ->with([
                'category',
                'images',
                'variants' => fn ($q) => $q->active()->orderByDesc('is_default')->orderBy('id'),
            ])
            ->orderBy('name')
            ->get()
            ->map(function (Product $p) {
                $fallbackImage = $p->images->first()?->image_url;

                return [
                    'id' => $p->id,
                    'name' => $p->name,
                    'brand' => $p->brand,
                    'category_id' => $p->category_id,
                    'category_name' => $p->category?->name ?? 'Other',
                    'variants' => $p->variants->map(fn (ProductVariant $v) => [
                        'id' => $v->id,
                        'sku' => $v->sku,
                        'variant_name' => $v->variant_name,
                        'unit_size' => $v->unit_size,
                        'image_url' => $v->image_url ?: $fallbackImage,
                        'mrp' => (float) $v->mrp,
                        'retail_price' => (float) $v->retail_price,
                        'bulk_price' => $v->bulk_price !== null ? (float) $v->bulk_price : (float) $v->retail_price,
                        'stock' => (int) $v->stock,
                    ])->values(),
                ];
            })
            ->filter(fn (array $p) => $p['variants']->isNotEmpty())
            ->values();
    }
}
