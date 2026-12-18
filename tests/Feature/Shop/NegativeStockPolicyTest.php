<?php

namespace Tests\Feature\Shop;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Address;
use App\Models\Cart;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class NegativeStockPolicyTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $customer;

    private User $retailer;

    private Address $address;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();

        $this->admin = User::factory()->create(['role' => UserRole::ADMIN]);
        $this->customer = User::factory()->create([
            'role' => UserRole::USER,
            'is_member' => true,
            'membership_expires_at' => now()->addMonth(),
        ]);
        $this->retailer = User::factory()->create([
            'role' => UserRole::RETAILER,
            'is_active' => true,
            'is_member' => true,
            'membership_expires_at' => now()->addMonth(),
        ]);
        RetailerProfile::create([
            'user_id' => $this->retailer->id,
            'shop_name' => 'Negative Stock Mart',
            'status' => 'VERIFIED',
            'approved_at' => now(),
        ]);
        $this->address = Address::create([
            'user_id' => $this->customer->id,
            'label' => 'Home',
            'line1' => '123 Main Rd',
            'city' => 'Purnea',
            'state' => 'Bihar',
            'pincode' => '854301',
            'phone' => '9876543210',
            'is_default' => true,
        ]);

        $cat = Category::create(['name' => 'Dairy', 'slug' => 'dairy-ns', 'is_active' => true]);
        $product = Product::create(['category_id' => $cat->id, 'name' => 'Milk', 'slug' => 'milk-ns', 'is_active' => true]);
        $this->variant = ProductVariant::create([
            'product_id' => $product->id,
            'variant_name' => '1L',
            'unit_size' => '1L',
            'sku' => 'NS-1L',
            'retail_price' => 60,
            'mrp' => 70,
            'bulk_price' => 50,
            'min_bulk_qty' => 2,
            'stock' => 5,
            'status' => 'active',
        ]);

        Setting::setValue('membership_required_customer', '0');
        Setting::setValue('membership_required_retailer', '0');
    }

    public function test_scenario_a_b_c_d_e_customer_and_retailer_negative_stock_and_cancellation(): void
    {
        // Scenario A: stock 5, order 15 -> -10
        $this->actingAs($this->customer)->postJson('/cart/add', ['variant_id' => $this->variant->id, 'quantity' => 15])->assertOk();
        $this->actingAs($this->customer)->post(route('checkout.place-order'), [
            'address_id' => $this->address->id,
            'payment_method' => PaymentMethod::COD->value,
        ])->assertRedirect();
        $this->assertSame(-10, $this->variant->fresh()->stock);

        // Scenario D: cancel order -> restored back to 5
        $orderA = Order::where('user_id', $this->customer->id)->latest('id')->firstOrFail();
        $this->actingAs($this->admin)->post(route('admin.orders.cancel', $orderA))->assertRedirect();
        $this->assertSame(5, $this->variant->fresh()->stock);

        // Scenario B: stock 0, order 10 -> -10
        $this->variant->update(['stock' => 0]);
        $this->actingAs($this->customer)->postJson('/cart/add', ['variant_id' => $this->variant->id, 'quantity' => 10])->assertOk();
        $this->actingAs($this->customer)->post(route('checkout.place-order'), [
            'address_id' => $this->address->id,
            'payment_method' => PaymentMethod::COD->value,
        ])->assertRedirect();
        $this->assertSame(-10, $this->variant->fresh()->stock);

        // Scenario C: stock -10, order 5 via retailer quick order -> -15
        $this->actingAs($this->retailer)->post(route('retailer.quick-order.store'), [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 5]],
            'payment_method' => PaymentMethod::COD->value,
        ])->assertRedirect(route('retailer.orders'));
        $this->assertSame(-15, $this->variant->fresh()->stock);

        // Scenario E: stock 5, two orders of 10 each -> -15
        $this->variant->update(['stock' => 5]);
        $this->actingAs($this->retailer)->post(route('retailer.quick-order.store'), [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 10]],
            'payment_method' => PaymentMethod::COD->value,
        ])->assertRedirect();
        $this->actingAs($this->retailer)->post(route('retailer.quick-order.store'), [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 10]],
            'payment_method' => PaymentMethod::COD->value,
        ])->assertRedirect();
        $this->assertSame(-15, $this->variant->fresh()->stock);
    }

    public function test_scenario_f_admin_order_quantity_increase_allows_negative_stock(): void
    {
        $this->variant->update(['stock' => 2]);
        $order = Order::create([
            'user_id' => $this->customer->id,
            'order_number' => 'ORD00007777',
            'total_amount' => 300,
            'subtotal' => 300,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::COD,
            'address' => ['line1' => 'Test'],
        ]);
        $item = $order->items()->create([
            'product_id' => $this->variant->product_id,
            'variant_id' => $this->variant->id,
            'product_name' => 'Milk',
            'variant_name' => '1L',
            'quantity' => 5,
            'price' => 60,
            'total' => 300,
        ]);

        // Increase order item quantity from 5 to 10 (diff = +5) when stock is 2 -> stock becomes -3
        $this->actingAs($this->admin)->put(route('admin.orders.update', $order), [
            'items' => [['id' => $item->id, 'quantity' => 10]],
        ])->assertRedirect();

        $this->assertSame(-3, $this->variant->fresh()->stock);
    }

    public function test_inertia_shares_delivery_config_and_cart_includes_actual_mrp(): void
    {
        Setting::setValue('delivery_charge_enabled', '1');
        Setting::setValue('delivery_charge_amount', '35');
        Setting::setValue('free_delivery_min_order', '300');

        $this->actingAs($this->customer)->postJson('/cart/add', ['variant_id' => $this->variant->id, 'quantity' => 2])
            ->assertOk()
            ->assertJsonPath("cart.{$this->variant->id}.mrp", 70);

        $this->actingAs($this->customer)->get('/my-orders')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('deliveryConfig.delivery_charge_enabled', true)
                ->where('deliveryConfig.delivery_charge_amount', 35)
                ->where('deliveryConfig.free_delivery_min_order', 300)
            );
    }

    public function test_guest_cart_merge_and_retailer_quick_cart_preserve_negative_and_zero_stock_quantities(): void
    {
        $this->variant->update(['stock' => -5]);

        // Guest cart merge must not drop or clamp negative-stock items
        $this->withSession([
            'cart' => [
                $this->variant->id => ['quantity' => 7],
            ],
        ]);
        Cart::mergeSessionCartFor($this->customer);

        $this->assertDatabaseHas('cart_items', [
            'product_variant_id' => $this->variant->id,
            'quantity' => 7,
        ]);

        // Retailer quick-order cart sync & page load must not drop or clamp zero/negative-stock items
        $this->actingAs($this->retailer)
            ->postJson(route('retailer.quick-order.cart.sync'), [
                'items' => [['variant_id' => $this->variant->id, 'quantity' => 6]],
            ])
            ->assertOk();

        $this->actingAs($this->retailer)
            ->get(route('retailer.quick-order'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('cartItems', 1)
                ->where('cartItems.0.quantity', 6)
            );
    }
}
