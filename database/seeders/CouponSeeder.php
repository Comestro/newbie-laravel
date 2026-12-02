<?php

namespace Database\Seeders;

use App\Models\Coupon;
use Illuminate\Database\Seeder;

class CouponSeeder extends Seeder
{
    public function run(): void
    {
        $coupons = [
            [
                'code' => 'WELCOME10',
                'type' => 'PERCENTAGE',
                'value' => 10,
                'min_order_amount' => 299,
                'max_discount_amount' => 150,
                'usage_limit' => 200,
                'used_count' => 14,
                'expires_at' => now()->addMonths(3),
                'is_active' => true,
            ],
            [
                'code' => 'DAIRY50',
                'type' => 'FIXED',
                'value' => 50,
                'min_order_amount' => 499,
                'max_discount_amount' => null,
                'usage_limit' => 100,
                'used_count' => 8,
                'expires_at' => now()->addMonths(2),
                'is_active' => true,
            ],
            [
                'code' => 'BULK15',
                'type' => 'PERCENTAGE',
                'value' => 15,
                'min_order_amount' => 2000,
                'max_discount_amount' => 500,
                'usage_limit' => 50,
                'used_count' => 5,
                'expires_at' => now()->addMonths(6),
                'is_active' => true,
            ],
            [
                'code' => 'FRESH100',
                'type' => 'FIXED',
                'value' => 100,
                'min_order_amount' => 1200,
                'max_discount_amount' => null,
                'usage_limit' => 75,
                'used_count' => 3,
                'expires_at' => now()->addMonths(1),
                'is_active' => true,
            ],
            [
                'code' => 'OLD20',
                'type' => 'PERCENTAGE',
                'value' => 20,
                'min_order_amount' => 500,
                'max_discount_amount' => 200,
                'usage_limit' => 25,
                'used_count' => 25,
                'expires_at' => now()->subDays(10),
                'is_active' => false,
            ],
        ];

        foreach ($coupons as $coupon) {
            Coupon::firstOrCreate(
                ['code' => $coupon['code']],
                $coupon
            );
        }
    }
}

