<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Product extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected $casts = [
        'details' => 'array',
    ];

    public function getIsActiveAttribute(): bool
    {
        return ($this->attributes['status'] ?? 'active') === 'active';
    }

    public function setIsActiveAttribute($value): void
    {
        $this->attributes['status'] = filter_var($value, FILTER_VALIDATE_BOOLEAN) ? 'active' : 'inactive';
    }

    public function scopeActive($query)
    {
        return $query->where('status', 'active');
    }

    public function getRouteKeyName()
    {
        return 'slug';
    }

    protected static function boot()
    {
        parent::boot();

        static::saving(function ($product) {
            if (empty($product->slug)) {
                $product->slug = Str::slug($product->name);
            }
        });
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

    public function primaryImage(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(ProductImage::class)->where('is_primary', true);
    }

    public static function posCatalog(): \Illuminate\Support\Collection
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
