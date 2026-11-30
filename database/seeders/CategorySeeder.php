<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Main category: Dairy
        $dairy = Category::updateOrCreate(
            ['slug' => 'dairy'],
            [
                'name' => 'Dairy',
                'icon' => 'https://ik.imagekit.io/man96/products/seeded/medha-range.jpg',
                'is_active' => true,
            ]
        );

        $dairySubcategories = [
            ['name' => 'Milk', 'slug' => 'milk', 'icon' => 'https://ik.imagekit.io/man96/products/seeded/medha-taaza.jpg'],
            ['name' => 'Curd / Dahi', 'slug' => 'curd-dahi', 'icon' => 'https://ik.imagekit.io/man96/products/seeded/medha-dahi-cup.jpg'],
            ['name' => 'Paneer', 'slug' => 'paneer', 'icon' => 'https://ik.imagekit.io/man96/products/seeded/medha-range.jpg'],
            ['name' => 'Lassi & Beverages', 'slug' => 'lassi-and-beverages', 'icon' => 'https://ik.imagekit.io/man96/products/seeded/medha-lassi.jpg'],
        ];

        foreach ($dairySubcategories as $sub) {
            Category::updateOrCreate(
                ['slug' => $sub['slug']],
                [
                    'parent_id' => $dairy->id,
                    'name' => $sub['name'],
                    'icon' => $sub['icon'],
                    'is_active' => true,
                ]
            );
        }

        // Main category: Water
        Category::updateOrCreate(
            ['slug' => 'water'],
            [
                'name' => 'Water',
                'icon' => 'https://ik.imagekit.io/man96/products/seeded/bailley-water.jpg',
                'is_active' => true,
            ]
        );
    }
}
