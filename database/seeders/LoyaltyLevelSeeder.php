<?php

namespace Database\Seeders;

use App\Models\LoyaltyLevel;
use Illuminate\Database\Seeder;

class LoyaltyLevelSeeder extends Seeder
{
    public function run(): void
    {
        $defaults = [
            [
                'name' => 'Bronze',
                'slug' => 'bronze',
                'minimum_lifetime_spending' => 0,
                'reward_points' => 0,
                'reward_enabled' => false,
                'badge_color' => '#b45309',
                'sort_order' => 1,
                'is_active' => true,
            ],
            [
                'name' => 'Silver',
                'slug' => 'silver',
                'minimum_lifetime_spending' => 2000,
                'reward_points' => 100,
                'reward_enabled' => true,
                'badge_color' => '#64748b',
                'sort_order' => 2,
                'is_active' => true,
            ],
            [
                'name' => 'Gold',
                'slug' => 'gold',
                'minimum_lifetime_spending' => 5000,
                'reward_points' => 500,
                'reward_enabled' => true,
                'badge_color' => '#eab308',
                'sort_order' => 3,
                'is_active' => true,
            ],
            [
                'name' => 'Platinum',
                'slug' => 'platinum',
                'minimum_lifetime_spending' => 10000,
                'reward_points' => 1000,
                'reward_enabled' => true,
                'badge_color' => '#0ea5e9',
                'sort_order' => 4,
                'is_active' => true,
            ],
        ];

        foreach ($defaults as $level) {
            LoyaltyLevel::firstOrCreate(
                ['slug' => $level['slug']],
                $level
            );
        }
    }
}

