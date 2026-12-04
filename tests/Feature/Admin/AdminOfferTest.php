<?php

namespace Tests\Feature\Admin;

use App\Enums\OrderStatus;
use App\Models\Address;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Offer;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminOfferTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_admin_can_crud_and_toggle_offers_and_non_admin_is_blocked(): void
    {
        $customer = User::where('email', 'user@newbie.com')->first();
        $admin = User::where('email', 'admin@newbie.com')->first();
        $category = Category::first();

        $this->actingAs($customer)->get('/admin/offers')->assertForbidden();

        $this->actingAs($admin)
            ->post('/admin/offers', [
                'title' => 'New User ₹100 Off',
                'badge_text' => '₹100 OFF',
                'type' => 'FIXED',
                'value' => 100,
                'min_order_amount' => 500,
                'audience' => Offer::AUDIENCE_NEW_USERS,
                'scope' => Offer::SCOPE_ALL_PRODUCTS,
                'is_active' => true,
            ])
            ->assertRedirect(route('admin.offers.index'));

        $offer = Offer::where('title', 'New User ₹100 Off')->firstOrFail();
        $this->assertEquals(500.0, (float) $offer->min_order_amount);

        $this->actingAs($admin)
            ->put("/admin/offers/{$offer->id}", [
                'title' => 'Milk 10% Special',
                'type' => 'PERCENT',
                'value' => 10,
                'min_order_amount' => 0,
                'audience' => Offer::AUDIENCE_ALL,
                'scope' => Offer::SCOPE_CATEGORY,
                'category_id' => $category->id,
                'is_active' => true,
            ])
            ->assertRedirect(route('admin.offers.index'));

        $offer->refresh();
        $this->assertEquals('Milk 10% Special', $offer->title);
        $this->assertEquals($category->id, $offer->category_id);

        $this->actingAs($admin)
            ->post("/admin/offers/{$offer->id}/toggle-active")
            ->assertRedirect();
        $this->assertFalse($offer->fresh()->is_active);

        $this->actingAs($admin)
            ->delete("/admin/offers/{$offer->id}")
            ->assertRedirect(route('admin.offers.index'));
        $this->assertDatabaseMissing('offers', ['id' => $offer->id]);
    }

    public function test_new_user_offer_applies_only_to_first_order_and_stacks_with_coupon(): void
    {
        $user = User::factory()->create([
            'role' => 'USER',
            'is_member' => true,
            'membership_paid_at' => now(),
            'membership_expires_at' => now()->addMonth(),
        ]);
        $address = Address::create([
            'user_id' => $user->id,
            'label' => 'Home',
            'phone' => '9876543210',
            'line1' => '123 Main St',
            'city' => 'Patna',
            'state' => 'Bihar',
            'pincode' => '800001',
            'is_default' => true,
        ]);

        $variant = ProductVariant::where('stock', '>=', 10)->firstOrFail();
        $variant->update(['retail_price' => 300, 'stock' => 20]);

        $offer = Offer::create([
            'title' => 'New User ₹100 Off',
            'type' => 'FIXED',
            'value' => 100,
            'min_order_amount' => 500,
            'audience' => Offer::AUDIENCE_NEW_USERS,
            'scope' => Offer::SCOPE_ALL_PRODUCTS,
            'is_active' => true,
        ]);

        $coupon = Coupon::create([
            'code' => 'EXTRA50',
            'type' => 'FIXED',
            'value' => 50,
            'min_order_amount' => 200,
            'is_active' => true,
        ]);

        $this->actingAs($user)->post('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 2, // 600 subtotal
        ]);

        $this->actingAs($user)
            ->post('/checkout', [
                'address_id' => $address->id,
                'payment_method' => 'COD',
                'coupon_code' => $coupon->code,
            ])
            ->assertRedirect();

        $order = Order::where('user_id', $user->id)->firstOrFail();
        $this->assertEquals($offer->id, $order->offer_id);
        $this->assertEquals(100.0, (float) $order->offer_discount);
        $this->assertEquals(50.0, (float) $order->coupon_discount);
        $this->assertEquals(150.0, (float) $order->discount);

        // Second order should no longer qualify for NEW_USERS offer
        $this->actingAs($user)->post('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 2,
        ]);

        $this->actingAs($user)
            ->post('/checkout', [
                'address_id' => $address->id,
                'payment_method' => 'COD',
            ])
            ->assertRedirect();

        $secondOrder = Order::where('user_id', $user->id)->latest('id')->firstOrFail();
        $this->assertNull($secondOrder->offer_id);
        $this->assertEquals(0.0, (float) $secondOrder->offer_discount);
    }

    public function test_category_offer_includes_subcategories_and_excludes_other_categories(): void
    {
        $user = User::factory()->create([
            'role' => 'USER',
            'is_member' => true,
            'membership_paid_at' => now(),
            'membership_expires_at' => now()->addMonth(),
        ]);

        $parentCat = Category::create(['name' => 'Dairy Parent', 'slug' => 'dairy-parent', 'is_active' => true]);
        $subCat = Category::create(['name' => 'Milk Sub', 'slug' => 'milk-sub', 'parent_id' => $parentCat->id, 'is_active' => true]);
        $otherCat = Category::create(['name' => 'Snacks Other', 'slug' => 'snacks-other', 'is_active' => true]);

        $milkProduct = Product::create(['category_id' => $subCat->id, 'name' => 'Test Milk', 'slug' => 'test-milk', 'brand' => 'Medha', 'is_active' => true]);
        $milkVariant = ProductVariant::create([
            'product_id' => $milkProduct->id,
            'sku' => 'TEST-MILK-1',
            'variant_name' => '1L',
            'unit_size' => '1L',
            'retail_price' => 200,
            'bulk_price' => 180,
            'mrp' => 220,
            'stock' => 20,
            'status' => 'active',
        ]);

        $snackProduct = Product::create(['category_id' => $otherCat->id, 'name' => 'Test Snack', 'slug' => 'test-snack', 'brand' => 'Brand', 'is_active' => true]);
        $snackVariant = ProductVariant::create([
            'product_id' => $snackProduct->id,
            'sku' => 'TEST-SNACK-1',
            'variant_name' => '100g',
            'unit_size' => '100g',
            'retail_price' => 500,
            'bulk_price' => 450,
            'mrp' => 550,
            'stock' => 20,
            'status' => 'active',
        ]);

        Offer::create([
            'title' => '10% Off Dairy',
            'type' => 'PERCENT',
            'value' => 10,
            'min_order_amount' => 0,
            'audience' => Offer::AUDIENCE_ALL,
            'scope' => Offer::SCOPE_CATEGORY,
            'category_id' => $parentCat->id,
            'is_active' => true,
        ]);

        $cart = [
            $milkVariant->id => ['id' => $milkVariant->id, 'price' => 200, 'quantity' => 1],
            $snackVariant->id => ['id' => $snackVariant->id, 'price' => 500, 'quantity' => 1],
        ];

        $best = Offer::bestApplicableOffer($cart, $user);
        $this->assertNotNull($best);
        // 10% of 200 (Milk in subcategory) = 20, NOT 10% of 700
        $this->assertEquals(20.0, $best['discount']);
    }
}
