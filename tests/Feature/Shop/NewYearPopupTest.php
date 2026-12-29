<?php

namespace Tests\Feature\Shop;

use App\Enums\UserRole;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NewYearPopupTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_new_year_popup_schedule_and_exact_ist_expiration_boundary(): void
    {
        $activeTimestamps = [
            '2026-12-29 10:00:00',
            '2027-01-01 00:00:00',
            '2027-01-05 12:00:00',
            '2027-01-05 23:59:59',
        ];

        foreach ($activeTimestamps as $timestamp) {
            Carbon::setTestNow(Carbon::createFromFormat('Y-m-d H:i:s', $timestamp, 'Asia/Kolkata'));

            $this->get('/preview')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('newYearPopup.active', true)
                    ->where('newYearPopup.timezone', 'Asia/Kolkata')
                    ->where('newYearPopup.expiresAt', '2027-01-06T00:00:00+05:30')
                );
        }

        $expiredTimestamps = [
            '2027-01-06 00:00:00',
            '2027-01-06 00:00:01',
            '2027-01-10 15:30:00',
        ];

        foreach ($expiredTimestamps as $timestamp) {
            Carbon::setTestNow(Carbon::createFromFormat('Y-m-d H:i:s', $timestamp, 'Asia/Kolkata'));

            $this->get('/preview')
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('newYearPopup.active', false)
                );
        }
    }

    public function test_new_year_popup_shows_for_guest_customer_and_retailer_on_public_storefront_pages(): void
    {
        $this->seed(DatabaseSeeder::class);
        Carbon::setTestNow(Carbon::create(2027, 1, 1, 9, 0, 0, 'Asia/Kolkata'));

        $product = Product::where('status', 'active')->firstOrFail();

        // Guest on homepage and product page
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', true));

        $this->get(route('product.show', ['product' => $product->slug]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', true));

        $this->get('/dairy-products-in-purnea')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', true));

        // Authenticated customer on storefront
        $customer = User::where('email', 'user@newbie.com')->firstOrFail();
        $this->actingAs($customer)
            ->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', true));

        // Authenticated retailer on storefront
        $retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $this->actingAs($retailer)
            ->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', true));
    }

    public function test_new_year_popup_is_hidden_on_admin_staff_retailer_portal_and_checkout_pages(): void
    {
        $this->seed(DatabaseSeeder::class);
        Carbon::setTestNow(Carbon::create(2027, 1, 2, 12, 0, 0, 'Asia/Kolkata'));

        $admin = User::where('email', 'admin@newbie.com')->firstOrFail();
        $this->actingAs($admin)
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', false));

        $staff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['dashboard'],
        ]);
        $this->actingAs($staff)
            ->get('/admin/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', false));

        $retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $this->actingAs($retailer)
            ->get('/retailer/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', false));

        $customer = User::where('email', 'user@newbie.com')->firstOrFail();
        $variant = ProductVariant::where('status', 'active')->firstOrFail();
        $this->actingAs($customer)->postJson('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ])->assertOk();

        $this->actingAs($customer)
            ->get('/checkout')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('newYearPopup.active', false));
    }
}
