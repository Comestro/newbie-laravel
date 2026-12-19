<?php

namespace Tests\Feature\Retailer;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use App\Notifications\NewOrderReceivedNotification;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class RetailerQuickOrderTest extends TestCase
{
    use RefreshDatabase;

    protected User $retailer;
    protected User $customer;
    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $this->customer = User::where('email', 'user@newbie.com')->firstOrFail();
        $this->admin = User::where('email', 'admin@newbie.com')->firstOrFail();
    }

    public function test_retailer_login_redirects_to_retailer_dashboard(): void
    {
        $response = $this->post('/login', [
            'email' => $this->retailer->email,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('retailer.dashboard'));
    }

    public function test_retailer_can_view_dashboard_and_quick_order_page(): void
    {
        $this->actingAs($this->retailer)
            ->get(route('retailer.dashboard'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Retailer/Dashboard')
                ->has('stats')
            );

        $this->actingAs($this->retailer)
            ->get(route('retailer.quick-order'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Retailer/QuickOrder')
                ->has('products', \App\Models\Product::where('status', 'active')->count())
                ->where('canPlaceOrder', true)
            );
    }

    public function test_verified_retailer_can_place_quick_order(): void
    {
        Notification::fake();

        $variant = ProductVariant::where('stock', '>=', 5)->firstOrFail();
        $initialStock = $variant->stock;
        $expectedPrice = $variant->bulk_price !== null
            ? (float) $variant->bulk_price
            : (float) $variant->retail_price;

        $response = $this->actingAs($this->retailer)->post(route('retailer.quick-order.store'), [
            'items' => [
                ['variant_id' => $variant->id, 'quantity' => 4],
            ],
            'notes' => 'Morning milk dispatch',
        ]);

        $response->assertRedirect(route('retailer.orders'));

        $order = Order::latest('id')->firstOrFail();
        $expectedSubtotal = round($expectedPrice * 4, 2);
        $expectedTotal = round($expectedSubtotal + \App\Models\Setting::calculateDeliveryFee($expectedSubtotal), 2);

        $this->assertSame($this->retailer->id, $order->user_id);
        $this->assertEquals($expectedTotal, (float) $order->total_amount);
        $this->assertSame(OrderStatus::PENDING, $order->status);
        $this->assertSame(PaymentMethod::COD, $order->payment_method);
        $this->assertSame(PaymentStatus::PENDING, $order->payment_status);
        $this->assertSame('Morning milk dispatch', $order->notes);

        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'variant_id' => $variant->id,
            'quantity' => 4,
        ]);

        $variant->refresh();
        $this->assertSame($initialStock - 4, $variant->stock);

        Notification::assertSentTo(
            $this->admin,
            NewOrderReceivedNotification::class,
            fn ($notification) => $notification->order->id === $order->id
        );
    }

    public function test_pending_kyc_retailer_cannot_place_quick_order(): void
    {
        $pendingRetailer = User::where('email', 'manoj.bhandar@example.com')->firstOrFail();
        $variant = ProductVariant::firstOrFail();

        $this->actingAs($pendingRetailer)
            ->post(route('retailer.quick-order.store'), [
                'items' => [['variant_id' => $variant->id, 'quantity' => 1]],
            ])
            ->assertRedirect();

        $this->assertDatabaseMissing('orders', [
            'user_id' => $pendingRetailer->id,
        ]);
    }

    public function test_non_retailer_cannot_access_retailer_quick_order(): void
    {
        $this->actingAs($this->customer)
            ->get(route('retailer.quick-order'))
            ->assertForbidden();
    }

    public function test_retailer_can_apply_coupon_and_place_quick_order_with_discount(): void
    {
        Notification::fake();

        $variant = ProductVariant::where('stock', '>=', 5)->firstOrFail();
        $unitPrice = $variant->bulk_price !== null
            ? (float) $variant->bulk_price
            : (float) $variant->retail_price;
        $subtotal = round($unitPrice * 2, 2);

        $coupon = Coupon::create([
            'code' => 'BULK50',
            'type' => 'FIXED',
            'value' => 50,
            'min_order_amount' => 100,
            'is_active' => true,
        ]);

        $this->actingAs($this->retailer)
            ->postJson(route('retailer.quick-order.apply-coupon'), [
                'code' => 'bulk50',
                'subtotal' => $subtotal,
            ])
            ->assertOk()
            ->assertJson([
                'code' => 'BULK50',
                'discount' => 50,
            ]);

        $this->actingAs($this->retailer)
            ->post(route('retailer.quick-order.store'), [
                'items' => [['variant_id' => $variant->id, 'quantity' => 2]],
                'payment_method' => PaymentMethod::COD->value,
                'coupon_code' => 'BULK50',
            ])
            ->assertRedirect(route('retailer.orders'));

        $order = Order::latest('id')->firstOrFail();
        $this->assertSame('BULK50', $order->coupon_code);
        $this->assertEquals(50, (float) $order->coupon_discount);
        $discountedSubtotal = max(0, round($subtotal - 50, 2));
        $expectedTotal = round($discountedSubtotal + \App\Models\Setting::calculateDeliveryFee($discountedSubtotal), 2);
        $this->assertEquals($expectedTotal, (float) $order->total_amount);
        $this->assertSame(1, $coupon->fresh()->used_count);
    }

    public function test_retailer_quick_order_cart_syncs_with_database_and_clears_on_order(): void
    {
        Notification::fake();

        $variant = ProductVariant::where('stock', '>=', 10)->firstOrFail();

        $this->actingAs($this->retailer)
            ->postJson(route('retailer.quick-order.cart.sync'), [
                'items' => [
                    ['variant_id' => $variant->id, 'quantity' => 5],
                ],
            ])
            ->assertOk()
            ->assertJson(['ok' => true]);

        $this->assertDatabaseHas('carts', ['user_id' => $this->retailer->id]);
        $this->assertDatabaseHas('cart_items', [
            'product_variant_id' => $variant->id,
            'quantity' => 5,
        ]);

        $this->actingAs($this->retailer)
            ->get(route('retailer.quick-order'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Retailer/QuickOrder')
                ->has('cartItems', 1)
                ->where('cartItems.0.variant_id', $variant->id)
                ->where('cartItems.0.quantity', 5)
            );

        $this->actingAs($this->retailer)
            ->post(route('retailer.quick-order.store'), [
                'items' => [['variant_id' => $variant->id, 'quantity' => 5]],
                'payment_method' => PaymentMethod::COD->value,
            ])
            ->assertRedirect(route('retailer.orders'));

        $this->assertDatabaseMissing('cart_items', [
            'product_variant_id' => $variant->id,
        ]);
    }

    public function test_retailer_quick_order_previews_offer_and_redeems_loyalty_points(): void
    {
        $variant = ProductVariant::where('stock', '>=', 10)->firstOrFail();
        $variant->update(['bulk_price' => 200, 'min_bulk_qty' => 1, 'stock' => 20]);
        $this->retailer->update(['loyalty_points' => 500]); // ₹5 worth at default 100 pts/₹

        $offer = \App\Models\Offer::create([
            'title' => 'Retailer ₹50 Off',
            'type' => 'FIXED',
            'value' => 50,
            'min_order_amount' => 300,
            'audience' => \App\Models\Offer::AUDIENCE_RETAILERS,
            'scope' => \App\Models\Offer::SCOPE_ALL_PRODUCTS,
            'is_active' => true,
        ]);

        $this->actingAs($this->retailer)
            ->postJson(route('retailer.quick-order.preview-offer'), [
                'items' => [['variant_id' => $variant->id, 'quantity' => 2]],
            ])
            ->assertOk()
            ->assertJsonPath('offer.id', $offer->id)
            ->assertJsonPath('offer.discount', 50);

        $this->actingAs($this->retailer)
            ->post(route('retailer.quick-order.store'), [
                'items' => [['variant_id' => $variant->id, 'quantity' => 2]],
                'payment_method' => PaymentMethod::COD->value,
                'points_to_use' => 500,
            ])
            ->assertRedirect(route('retailer.orders'));

        $order = \App\Models\Order::where('user_id', $this->retailer->id)->latest('id')->firstOrFail();
        $this->assertEquals($offer->id, $order->offer_id);
        $this->assertEquals(50.0, (float) $order->offer_discount);
        $this->assertEquals(500, (int) $order->points_used);
        $this->assertEquals(0, (int) $this->retailer->fresh()->loyalty_points);
    }
}

