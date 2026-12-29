<?php

namespace Database\Seeders;

use App\Models\Banner;
use Illuminate\Database\Seeder;

class BannerSeeder extends Seeder
{
    public function run(): void
    {
        if (Banner::count() > 0) {
            return;
        }

        Banner::insert([
            [
                'banner_image' => '/images/banners/milk-dairy-ai.jpg',
                'cta_link' => '/?category=milk',
                'sort_order' => 1,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'banner_image' => '/images/banners/water-ai.jpg',
                'cta_link' => '/?category=water',
                'sort_order' => 2,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'banner_image' => '/images/banners/beverages-ai.jpg',
                'cta_link' => '/?category=lassi-and-beverages',
                'sort_order' => 3,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }
}
