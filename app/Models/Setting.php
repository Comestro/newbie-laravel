<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    private const CACHE_TTL_SECONDS = 3600;

    private const CACHE_KEYS = [
        'loyalty' => 'settings:loyalty',
        'business' => 'settings:business',
        'delivery' => 'settings:delivery',
    ];

    protected $fillable = ['key', 'value'];

    protected static function booted(): void
    {
        static::saved(fn () => static::clearCache());
        static::deleted(fn () => static::clearCache());
    }

    public static function clearCache(): void
    {
        foreach (self::CACHE_KEYS as $cacheKey) {
            Cache::forget($cacheKey);
        }
    }

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $record = static::where('key', $key)->first();

        return $record ? $record->value : $default;
    }

    public static function setValue(string $key, mixed $value): void
    {
        static::updateOrCreate(
            ['key' => $key],
            ['value' => is_bool($value) ? ($value ? '1' : '0') : (string) $value]
        );
        static::clearCache();
    }

    public static function getLoyaltyConfig(): array
    {
        return Cache::remember(self::CACHE_KEYS['loyalty'], self::CACHE_TTL_SECONDS, function () {
            $all = static::whereIn('key', [
                'membership_fee',
                'membership_bonus_points',
                'points_per_rupee',
                'require_membership_for_order',
                'membership_required_for',
                'earn_points_on_order',
                'points_per_100_rupees',
                'shopping_levels_enabled',
                'level_up_rewards_enabled',
                'milestone_rewards_enabled',
            ])->pluck('value', 'key');

            $requiredFor = $all['membership_required_for'] ?? 'both';

            return [
                'membership_fee' => (float) ($all['membership_fee'] ?? 49),
                'membership_bonus_points' => (int) ($all['membership_bonus_points'] ?? 5000),
                'points_per_rupee' => max(1, (int) ($all['points_per_rupee'] ?? 100)),
                'require_membership_for_order' => filter_var($all['require_membership_for_order'] ?? '1', FILTER_VALIDATE_BOOLEAN),
                'membership_required_for' => in_array($requiredFor, ['both', 'retailer'], true) ? $requiredFor : 'both',
                'earn_points_on_order' => filter_var($all['earn_points_on_order'] ?? '1', FILTER_VALIDATE_BOOLEAN),
                'points_per_100_rupees' => max(0, (int) ($all['points_per_100_rupees'] ?? 1)),
                'shopping_levels_enabled' => filter_var($all['shopping_levels_enabled'] ?? '1', FILTER_VALIDATE_BOOLEAN),
                'level_up_rewards_enabled' => filter_var($all['level_up_rewards_enabled'] ?? '1', FILTER_VALIDATE_BOOLEAN),
                'milestone_rewards_enabled' => filter_var($all['milestone_rewards_enabled'] ?? '1', FILTER_VALIDATE_BOOLEAN),
            ];
        });
    }

    public static function getBusinessConfig(): array
    {
        return Cache::remember(self::CACHE_KEYS['business'], self::CACHE_TTL_SECONDS, function () {
            $all = static::whereIn('key', [
                'store_name',
                'store_proprietor',
                'store_email',
                'store_phone',
                'store_gstin',
                'store_pan',
                'store_address',
            ])->pluck('value', 'key');

            return [
                'store_name' => ! empty($all['store_name']) ? $all['store_name'] : 'Newbie Services',
                'store_proprietor' => ! empty($all['store_proprietor']) ? $all['store_proprietor'] : 'Waseem Reza',
                'store_email' => ! empty($all['store_email']) ? $all['store_email'] : 'waseem.purnea@gmail.com',
                'store_phone' => ! empty($all['store_phone']) ? $all['store_phone'] : '+91 9973386688',
                'store_gstin' => $all['store_gstin'] ?? '',
                'store_pan' => $all['store_pan'] ?? '',
                'store_address' => ! empty($all['store_address']) ? $all['store_address'] : 'Sipahi Tola, Madhubani Road, Purnea',
            ];
        });
    }

    public static function getDeliveryConfig(): array
    {
        return Cache::remember(self::CACHE_KEYS['delivery'], self::CACHE_TTL_SECONDS, function () {
            $all = static::whereIn('key', [
                'delivery_charge_enabled',
                'delivery_charge_amount',
                'free_delivery_min_order',
            ])->pluck('value', 'key');

            return [
                'delivery_charge_enabled' => filter_var($all['delivery_charge_enabled'] ?? '1', FILTER_VALIDATE_BOOLEAN),
                'delivery_charge_amount' => max(0, (float) ($all['delivery_charge_amount'] ?? 40)),
                'free_delivery_min_order' => max(0, (float) ($all['free_delivery_min_order'] ?? 499)),
            ];
        });
    }

    public static function calculateDeliveryFee(float $itemsTotal): float
    {
        $config = static::getDeliveryConfig();

        if (! $config['delivery_charge_enabled']) {
            return 0.0;
        }

        if ($config['free_delivery_min_order'] > 0 && $itemsTotal >= $config['free_delivery_min_order']) {
            return 0.0;
        }

        return round($config['delivery_charge_amount'], 2);
    }
}
