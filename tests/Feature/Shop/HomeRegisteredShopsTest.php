<?php

namespace Tests\Feature\Shop;

use App\Enums\UserRole;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HomeRegisteredShopsTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_page_shows_only_active_verified_registered_shops(): void
    {
        $verifiedOwner = User::factory()->create([
            'name' => 'Waseem Reza',
            'phone' => '9973386688',
            'role' => UserRole::RETAILER,
            'is_active' => true,
        ]);

        RetailerProfile::create([
            'user_id' => $verifiedOwner->id,
            'shop_name' => 'Newbie Mart',
            'shop_address' => 'Shop 11, Station Road, Purnea',
            'shop_image' => 'https://ik.imagekit.io/demo/shop.jpg',
            'gst_number' => '10ABCDE1234F1Z5',
            'aadhaar_card' => '123456789012',
            'status' => 'VERIFIED',
            'approved_at' => now(),
        ]);

        $pendingOwner = User::factory()->create([
            'role' => UserRole::RETAILER,
            'is_active' => true,
        ]);

        RetailerProfile::create([
            'user_id' => $pendingOwner->id,
            'shop_name' => 'Pending Store',
            'shop_address' => 'Hidden Road',
            'shop_image' => 'https://ik.imagekit.io/demo/pending.jpg',
            'status' => 'PENDING',
        ]);

        $verifiedWithoutImage = User::factory()->create([
            'role' => UserRole::RETAILER,
            'is_active' => true,
        ]);

        RetailerProfile::create([
            'user_id' => $verifiedWithoutImage->id,
            'shop_name' => 'No Image Store',
            'shop_address' => 'Empty Photo St',
            'shop_image' => null,
            'status' => 'VERIFIED',
            'approved_at' => now(),
        ]);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Shop/Home')
                ->has('registeredShops', 1)
                ->where('registeredShops.0.shop_name', 'Newbie Mart')
                ->where('registeredShops.0.owner_name', 'Waseem Reza')
                ->where('registeredShops.0.phone', '99733*****')
                ->missing('registeredShops.0.aadhaar_card')
            );
    }
}

