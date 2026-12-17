<?php

namespace Tests\Feature\Shop;

use App\Models\Address;
use App\Models\Cart;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ShopCartCheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_cart_endpoints_return_json_for_optimistic_updates(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $variant = ProductVariant::first();

        $this->actingAs($user)
            ->postJson('/cart/add', ['variant_id' => $variant->id, 'quantity' => 2])
            ->assertOk()
            ->assertJsonPath("cart.{$variant->id}.quantity", 2);

        $this->actingAs($user)
            ->postJson('/cart/update', ['variant_id' => $variant->id, 'change' => 1])
            ->assertOk()
            ->assertJsonPath("cart.{$variant->id}.quantity", 3);

        $this->actingAs($user)
            ->postJson('/cart/remove', ['variant_id' => $variant->id])
            ->assertOk()
            ->assertJson([
                'cart' => [],
                'message' => 'Item removed from cart.',
            ]);
    }

    public function test_cart_and_checkout_flow(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $variant = ProductVariant::first();

        // 1. Add to cart (stored in carts / cart_items tables for authenticated user)
        $response = $this->actingAs($user)->post('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 2,
        ]);
        $response->assertRedirect();
        $this->assertDatabaseHas('carts', ['user_id' => $user->id]);
        $this->assertDatabaseHas('cart_items', [
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);

        // 2. Update cart
        $this->actingAs($user)->post('/cart/update', [
            'variant_id' => $variant->id,
            'change' => 1,
        ]);
        $this->assertDatabaseHas('cart_items', [
            'product_variant_id' => $variant->id,
            'quantity' => 3,
        ]);

        // 3. Create Address
        $this->actingAs($user)->post('/my-addresses', [
            'label' => 'Home',
            'line1' => '123 Main St',
            'city' => 'Bengaluru',
            'state' => 'Karnataka',
            'pincode' => '560001',
            'phone' => '9876543210',
            'is_default' => true,
        ]);
        $address = Address::where('user_id', $user->id)->first();
        $this->assertNotNull($address);

        // 4. Place order
        $orderRes = $this->actingAs($user)->post('/checkout', [
            'address_id' => $address->id,
        ]);
        $orderRes->assertRedirect();
        $this->assertDatabaseHas('orders', [
            'user_id' => $user->id,
            'address_id' => $address->id,
        ]);
    }

    public function test_wishlist_toggle(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $product = Product::first();

        // Toggle on
        $this->actingAs($user)->post("/wishlist/{$product->id}/toggle");
        $this->assertDatabaseHas('wishlists', [
            'user_id' => $user->id,
            'product_id' => $product->id,
        ]);

        // Toggle off
        $this->actingAs($user)->post("/wishlist/{$product->id}/toggle");
        $this->assertDatabaseMissing('wishlists', [
            'user_id' => $user->id,
            'product_id' => $product->id,
        ]);
    }

    public function test_wishlist_toggle_returns_json_for_optimistic_updates(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $product = Product::first();
        $variant = $product->variants()->first();

        $this->actingAs($user)
            ->postJson("/wishlist/{$product->id}/toggle", ['variant_id' => $variant->id])
            ->assertOk()
            ->assertJson([
                'wishlisted' => true,
                'message' => 'Added to wishlist',
                'wishlistProductIds' => [$product->id],
                'wishlistVariantIds' => [$variant->id],
            ]);

        $this->actingAs($user)
            ->postJson("/wishlist/{$product->id}/toggle", ['variant_id' => $variant->id])
            ->assertOk()
            ->assertJson([
                'wishlisted' => false,
                'message' => 'Removed from wishlist',
                'wishlistProductIds' => [],
                'wishlistVariantIds' => [],
            ]);
    }

    public function test_customer_and_retailer_wishlist_pages_render_with_relations(): void
    {
        $customer = User::where('email', 'user@newbie.com')->first();
        $product = Product::first();

        // 1. Customer wishlists product
        $this->actingAs($customer)->post("/wishlist/{$product->id}/toggle");
        $this->assertDatabaseHas('wishlists', [
            'user_id' => $customer->id,
            'product_id' => $product->id,
        ]);

        // Customer views /wishlist
        $res = $this->actingAs($customer)->get('/wishlist');
        $res->assertStatus(200);
        $res->assertInertia(fn ($page) => $page
            ->component('Customer/Wishlist')
            ->has('wishlists', 1)
            ->where('wishlistProductIds', [$product->id])
        );

        // 2. Retailer wishlists product
        $retailer = User::where('email', 'retailer@newbie.com')->first();
        $this->actingAs($retailer)->post("/wishlist/{$product->id}/toggle");
        $this->assertDatabaseHas('wishlists', [
            'user_id' => $retailer->id,
            'product_id' => $product->id,
        ]);

        // Retailer views /retailer/wishlist
        $resRetailer = $this->actingAs($retailer)->get('/retailer/wishlist');
        $resRetailer->assertStatus(200);
        $resRetailer->assertInertia(fn ($page) => $page
            ->component('Retailer/Wishlist')
            ->has('wishlists', 1)
            ->where('wishlistProductIds', [$product->id])
        );
    }

    public function test_guest_can_toggle_wishlist_and_view_wishlist_page(): void
    {
        $product = Product::first();

        // 1. Guest toggles product into wishlist
        $response = $this->post("/wishlist/{$product->id}/toggle");
        $response->assertSessionHas('wishlist', [$product->id]);

        // 2. Guest visiting /wishlist is redirected to login
        $pageRes = $this->get('/wishlist');
        $pageRes->assertRedirect('/login');

        // 3. Guest toggles again -> removed from session
        $removeRes = $this->post("/wishlist/{$product->id}/toggle");
        $removeRes->assertSessionHas('wishlist', []);
    }

    public function test_guest_wishlist_migrates_to_database_on_login(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $product = Product::first();

        // Guest has wishlist in session
        $this->withSession(['wishlist' => [$product->id]]);

        // User logs in
        $response = $this->post('/login', [
            'email' => 'user@newbie.com',
            'password' => 'password',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('wishlists', [
            'user_id' => $user->id,
            'product_id' => $product->id,
        ]);
    }

    public function test_wishlist_toggles_per_variant_independently(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $product = Product::has('variants', '>=', 2)->firstOrFail();
        $variants = $product->variants()->take(2)->get();
        $variant1 = $variants[0];
        $variant2 = $variants[1];

        // Wishlist only variant 1
        $this->actingAs($user)->post("/wishlist/{$product->id}/toggle", [
            'variant_id' => $variant1->id,
        ]);

        $this->assertDatabaseHas('wishlists', [
            'user_id' => $user->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant1->id,
        ]);
        $this->assertDatabaseMissing('wishlists', [
            'user_id' => $user->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant2->id,
        ]);

        // Inertia shares only variant 1 in wishlistVariantIds
        $this->actingAs($user)->get('/wishlist')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('wishlists', 1)
                ->where('wishlistVariantIds', [$variant1->id])
            );

        // Wishlist variant 2 independently
        $this->actingAs($user)->post("/wishlist/{$product->id}/toggle", [
            'variant_id' => $variant2->id,
        ]);

        $this->actingAs($user)->get('/wishlist')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('wishlists', 2)
                ->where('wishlistVariantIds', [$variant1->id, $variant2->id])
            );

        // Remove only variant 1; variant 2 stays
        $this->actingAs($user)->post("/wishlist/{$product->id}/toggle", [
            'variant_id' => $variant1->id,
        ]);

        $this->assertDatabaseMissing('wishlists', [
            'user_id' => $user->id,
            'product_variant_id' => $variant1->id,
        ]);
        $this->assertDatabaseHas('wishlists', [
            'user_id' => $user->id,
            'product_variant_id' => $variant2->id,
        ]);
    }

    public function test_retailer_adds_product_to_cart_enforces_min_bulk_qty_and_bulk_price(): void
    {
        $retailer = User::where('email', 'retailer@newbie.com')->first();
        $variant = ProductVariant::where('min_bulk_qty', '>', 1)->first();
        $this->assertNotNull($variant);

        // 1. Retailer adds to cart with quantity 1 (or default)
        $response = $this->actingAs($retailer)->post('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 1,
        ]);

        $response->assertRedirect();
        $cart = Cart::getFormattedCart($retailer);

        // Quantity should automatically be min_bulk_qty for retailer
        $this->assertEquals($variant->min_bulk_qty, $cart[$variant->id]['quantity']);
        // Price should be bulk_price
        $this->assertEquals((float) $variant->bulk_price, $cart[$variant->id]['price']);

        // 2. Decrementing below min_bulk_qty should remove item from cart
        $this->actingAs($retailer)->post('/cart/update', [
            'variant_id' => $variant->id,
            'change' => -1,
        ]);
        $updatedCart = Cart::getFormattedCart($retailer);
        $this->assertArrayNotHasKey($variant->id, $updatedCart);
    }

    public function test_can_add_and_update_cart_even_when_out_of_stock(): void
    {
        $variant = ProductVariant::first();
        $variant->update(['stock' => 0]);

        // 1. Adding 4 units when stock is 0 should succeed
        $res = $this->post('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 4,
        ]);
        $res->assertSessionMissing('error');
        $this->assertEquals(4, session('cart')[$variant->id]['quantity']);

        // 2. Incrementing past stock should also succeed
        $incRes = $this->post('/cart/update', [
            'variant_id' => $variant->id,
            'change' => 1,
        ]);
        $incRes->assertSessionMissing('error');
        $this->assertEquals(5, session('cart')[$variant->id]['quantity']);
    }

    public function test_razorpay_order_creation_and_signature_verification(): void
    {
        config()->set('services.razorpay.key', 'rzp_test_key');
        config()->set('services.razorpay.secret', 'rzp_test_secret');

        $user = User::where('email', 'user@newbie.com')->first();
        $variant = ProductVariant::with('product')->first();
        $address = Address::create([
            'user_id' => $user->id,
            'label' => 'Home',
            'line1' => '123 Main St',
            'city' => 'Patna',
            'state' => 'Bihar',
            'pincode' => '800001',
            'phone' => '9876543210',
        ]);

        $cart = [
            $variant->id => [
                'id' => $variant->id,
                'product_id' => $variant->product_id,
                'name' => $variant->product->name,
                'unit_size' => $variant->unit_size,
                'price' => 50,
                'quantity' => 2,
            ],
        ];

        $expectedPaise = \App\Services\PayLaterService::toPaise(100 + \App\Models\Setting::calculateDeliveryFee(100));

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'order_test_123',
                'amount' => $expectedPaise,
                'currency' => 'INR',
            ], 200),
            'https://api.razorpay.com/v1/payments/pay_test_456' => Http::response([
                'id' => 'pay_test_456',
                'order_id' => 'order_test_123',
                'amount' => $expectedPaise,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        // 1. Create Razorpay order
        $rzpRes = $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->postJson(route('checkout.razorpay-order'), ['address_id' => $address->id]);

        $rzpRes->assertOk()
            ->assertJson([
                'order_id' => 'order_test_123',
                'amount' => $expectedPaise,
                'currency' => 'INR',
                'key' => 'rzp_test_key',
            ]);

        // 2. Invalid signature fails
        $badRes = $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->post(route('checkout.place-order'), [
                'address_id' => $address->id,
                'payment_method' => 'ONLINE',
                'razorpay_order_id' => 'order_test_123',
                'razorpay_payment_id' => 'pay_test_456',
                'razorpay_signature' => 'invalid_sig',
            ]);

        $badRes->assertRedirect(route('checkout'));
        $badRes->assertSessionHas('error');

        // 3. Valid signature creates PAID order
        $validSignature = hash_hmac('sha256', 'order_test_123|pay_test_456', 'rzp_test_secret');

        $okRes = $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->post(route('checkout.place-order'), [
                'address_id' => $address->id,
                'payment_method' => 'ONLINE',
                'razorpay_order_id' => 'order_test_123',
                'razorpay_payment_id' => 'pay_test_456',
                'razorpay_signature' => $validSignature,
            ]);

        $okRes->assertRedirect();
        $this->assertDatabaseHas('orders', [
            'user_id' => $user->id,
            'payment_method' => 'ONLINE',
            'status' => 'PENDING',
            'payment_status' => 'PAID',
        ]);

        $order = Order::where('user_id', $user->id)->latest('id')->first();
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'user_id' => $user->id,
            'gateway' => 'razorpay',
            'method' => 'ONLINE',
            'status' => 'PAID',
            'gateway_order_id' => 'order_test_123',
            'gateway_payment_id' => 'pay_test_456',
        ]);
    }

    public function test_live_search_suggestions_returns_matching_variants(): void
    {
        $product = Product::where('status', 'active')->firstOrFail();

        $this->getJson('/search/suggestions?q='.urlencode($product->name))
            ->assertOk()
            ->assertJsonStructure([
                'items' => [
                    ['id', 'product_id', 'name', 'unit_size', 'price', 'stock', 'url'],
                ],
            ]);

        $this->getJson('/search/suggestions?q=')
            ->assertOk()
            ->assertExactJson(['items' => []]);
    }

    public function test_guest_cart_merges_into_database_on_login(): void
    {
        $user = User::where('email', 'user@newbie.com')->firstOrFail();
        $variant = ProductVariant::where('stock', '>', 5)->firstOrFail();

        // Add item as guest (session cart)
        $this->post('/cart/add', [
            'variant_id' => $variant->id,
            'quantity' => 2,
        ])->assertRedirect();

        // Login as user
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertRedirect();

        // Verify item was merged into user's database cart
        $this->assertDatabaseHas('carts', [
            'user_id' => $user->id,
        ]);

        $cart = Cart::where('user_id', $user->id)->firstOrFail();
        $this->assertDatabaseHas('cart_items', [
            'cart_id' => $cart->id,
            'product_variant_id' => $variant->id,
            'quantity' => 2,
        ]);
    }
}
