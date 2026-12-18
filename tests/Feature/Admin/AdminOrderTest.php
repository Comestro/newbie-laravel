<?php

namespace Tests\Feature\Admin;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Address;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use App\Notifications\OrderUpdatedNotification;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AdminOrderTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->admin = User::where('email', 'admin@newbie.com')->first();
        $this->customer = User::where('email', 'user@newbie.com')->first();
    }

    private function createSampleOrder(OrderStatus $status = OrderStatus::PENDING): Order
    {
        $variants = ProductVariant::with('product')->take(2)->get();

        $order = Order::create([
            'user_id' => $this->customer->id,
            'order_number' => 'NB'.rand(10000000, 99999999),
            'subtotal' => 200,
            'discount' => 0,
            'delivery_fee' => 15,
            'total_amount' => 215,
            'status' => $status,
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::COD,
        ]);

        foreach ($variants as $variant) {
            OrderItem::create([
                'order_id' => $order->id,
                'product_id' => $variant->product_id,
                'variant_id' => $variant->id,
                'product_name' => $variant->product->name,
                'variant_name' => $variant->unit_size,
                'quantity' => 2,
                'price' => 50,
                'total' => 100,
            ]);
        }

        return $order->load('items');
    }

    public function test_admin_can_edit_pending_order_quantities_and_remove_items(): void
    {
        $order = $this->createSampleOrder(OrderStatus::PENDING);
        $firstItem = $order->items->first();

        // Update first item quantity to 3 and remove second item
        $response = $this->actingAs($this->admin)->put(route('admin.orders.update', $order), [
            'items' => [
                ['id' => $firstItem->id, 'quantity' => 3],
            ],
            'admin_notes' => 'Removed out-of-stock item, updated qty.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success', 'Order updated successfully.');

        $order->refresh();
        $this->assertCount(1, $order->items);
        $this->assertEquals(3, $order->items->first()->quantity);
        $this->assertEquals(150.00, (float) $order->items->first()->total);
        $this->assertEquals(150.00, (float) $order->subtotal);
        $this->assertEquals(165.00, (float) $order->total_amount); // 150 + 15 delivery
        $this->assertEquals('Removed out-of-stock item, updated qty.', $order->admin_notes);
    }

    public function test_admin_can_confirm_order_and_sets_confirmed_at(): void
    {
        $order = $this->createSampleOrder(OrderStatus::PENDING);

        $response = $this->actingAs($this->admin)->post(route('admin.orders.status', $order), [
            'status' => OrderStatus::CONFIRMED->value,
        ]);

        $response->assertRedirect();
        $order->refresh();

        $this->assertEquals(OrderStatus::CONFIRMED, $order->status);
        $this->assertNotNull($order->confirmed_at);
    }

    public function test_admin_cannot_edit_delivered_or_cancelled_orders(): void
    {
        $order = $this->createSampleOrder(OrderStatus::DELIVERED);
        $firstItem = $order->items->first();

        $response = $this->actingAs($this->admin)->put(route('admin.orders.update', $order), [
            'items' => [
                ['id' => $firstItem->id, 'quantity' => 5],
            ],
        ]);

        $response->assertSessionHas('error');
        $this->assertEquals(2, $firstItem->fresh()->quantity);
    }

    public function test_non_admin_cannot_edit_order(): void
    {
        $order = $this->createSampleOrder(OrderStatus::PENDING);
        $firstItem = $order->items->first();

        $response = $this->actingAs($this->customer)->put(route('admin.orders.update', $order), [
            'items' => [
                ['id' => $firstItem->id, 'quantity' => 5],
            ],
        ]);

        $response->assertForbidden();
    }

    public function test_order_placement_edit_and_cancellation_update_variant_stock(): void
    {
        $variant = ProductVariant::with('product')->first();
        $initialStock = $variant->stock;

        $address = Address::create([
            'user_id' => $this->customer->id,
            'label' => 'Home',
            'line1' => '123 Main St',
            'city' => 'Patna',
            'state' => 'Bihar',
            'pincode' => '800001',
            'phone' => '9876543210',
        ]);

        // 1. Place order for 4 units -> stock decreases by 4
        $this->actingAs($this->customer)
            ->withSession([
                'cart' => [
                    $variant->id => [
                        'id' => $variant->id,
                        'product_id' => $variant->product_id,
                        'name' => $variant->product->name,
                        'unit_size' => $variant->unit_size,
                        'price' => $variant->retail_price,
                        'quantity' => 4,
                    ],
                ],
            ])
            ->post(route('checkout.place-order'), ['address_id' => $address->id])
            ->assertRedirect();

        $this->assertEquals($initialStock - 4, $variant->fresh()->stock);

        $order = Order::latest('id')->first();
        $this->assertEquals('ORD'.str_pad((string) $order->id, 8, '0', STR_PAD_LEFT), $order->order_number);
        $item = $order->items->first();

        // 2. Admin reduces qty from 4 to 2 -> stock restores by 2
        $this->actingAs($this->admin)->put(route('admin.orders.update', $order), [
            'items' => [['id' => $item->id, 'quantity' => 2]],
        ]);
        $this->assertEquals($initialStock - 2, $variant->fresh()->stock);

        // 3. Admin cancels order -> remaining 2 units restored to initialStock
        $this->actingAs($this->admin)->post(route('admin.orders.status', $order), [
            'status' => OrderStatus::CANCELLED->value,
        ]);
        $this->assertEquals($initialStock, $variant->fresh()->stock);
    }

    public function test_admin_can_generate_invoice_and_customer_can_view_it_after_generation(): void
    {
        Notification::fake();

        $order = $this->createSampleOrder();

        // Customer cannot view invoice before admin generates it
        $this->actingAs($this->customer)
            ->get(route('order.invoice', $order->order_number))
            ->assertNotFound();

        // Non-admin cannot generate invoice
        $this->actingAs($this->customer)
            ->post(route('admin.orders.generate-invoice', $order))
            ->assertForbidden();

        // Admin generates invoice
        $this->actingAs($this->admin)
            ->post(route('admin.orders.generate-invoice', $order))
            ->assertRedirect();

        $order->refresh();
        $expectedInvoiceNumber = 'INV-'.$order->order_number;
        $this->assertDatabaseHas('invoices', [
            'order_id' => $order->id,
            'user_id' => $this->customer->id,
            'invoice_number' => $expectedInvoiceNumber,
        ]);
        $this->assertNotNull($order->invoice);

        Notification::assertSentTo(
            $this->customer,
            OrderUpdatedNotification::class,
            fn ($notification) => $notification->event === 'invoice_generated'
                && $notification->order->id === $order->id
        );

        // Admin can view printable invoice
        $this->actingAs($this->admin)
            ->get(route('admin.orders.invoice', $order))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Invoices/Show')
                ->where('invoice.invoice_number', $expectedInvoiceNumber)
                ->where('invoice.snapshot.totals.total_amount', 215)
            );

        // Customer can view printable invoice and sees invoice in order detail
        $this->actingAs($this->customer)
            ->get(route('order.invoice', $order->order_number))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Invoices/Show')
                ->where('invoice.invoice_number', $expectedInvoiceNumber)
                ->where('invoice.snapshot.totals.total_amount', 215)
            );

        // Editing the order AFTER invoice generation must NOT mutate the saved invoice snapshot
        $item = $order->items()->first();
        $this->actingAs($this->admin)
            ->put(route('admin.orders.update', $order), [
                'items' => [['id' => $item->id, 'quantity' => 5]],
            ])
            ->assertRedirect();

        $this->actingAs($this->customer)
            ->get(route('order.invoice', $order->order_number))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('invoice.snapshot.totals.total_amount', 215)
                ->where('invoice.snapshot.items.0.quantity', 2)
            );

        // Regenerating the invoice updates the snapshot to reflect the edited order
        $this->actingAs($this->admin)
            ->post(route('admin.orders.generate-invoice', $order))
            ->assertRedirect();

        $this->actingAs($this->customer)
            ->get(route('order.invoice', $order->order_number))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('invoice.snapshot.items.0.quantity', 5)
            );

        $this->actingAs($this->customer)
            ->get(route('orderview', $order->order_number))
            ->assertInertia(fn ($page) => $page
                ->where('order.invoice.invoice_number', $expectedInvoiceNumber)
            );
    }

    public function test_admin_can_view_create_order_page(): void
    {
        $this->actingAs($this->admin)
            ->get(route('admin.orders.create'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Orders/Create')
                ->has('retailers')
                ->has('products', 13)
            );
    }

    public function test_admin_can_create_order_for_retailer(): void
    {
        Notification::fake();

        $retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $variant = ProductVariant::where('stock', '>=', 5)->firstOrFail();
        $initialStock = $variant->stock;
        $expectedUnitPrice = $variant->bulk_price !== null
            ? (float) $variant->bulk_price
            : (float) $variant->retail_price;

        $response = $this->actingAs($this->admin)->post(route('admin.orders.store'), [
            'user_id' => $retailer->id,
            'items' => [
                ['variant_id' => $variant->id, 'quantity' => 3],
            ],
            'delivery_fee' => 15,
            'discount' => 10,
            'status' => OrderStatus::CONFIRMED->value,
            'payment_status' => PaymentStatus::PAID->value,
            'payment_method' => PaymentMethod::ONLINE->value,
            'admin_notes' => 'phone order placed by admin',
        ]);

        $order = Order::latest('id')->firstOrFail();
        $response->assertRedirect(route('admin.orders.show', $order->id));

        $expectedSubtotal = round($expectedUnitPrice * 3, 2);
        $expectedTotal = max(0, round($expectedSubtotal - 10 + 15, 2));

        $this->assertSame($retailer->id, $order->user_id);
        $this->assertEquals($expectedSubtotal, (float) $order->subtotal);
        $this->assertEquals($expectedTotal, (float) $order->total_amount);
        $this->assertSame(OrderStatus::CONFIRMED, $order->status);
        $this->assertSame(PaymentStatus::PAID, $order->payment_status);
        $this->assertNotNull($order->confirmed_at);
        $this->assertSame('Phone order placed by admin', $order->admin_notes);

        $this->assertDatabaseHas('order_items', [
            'order_id' => $order->id,
            'variant_id' => $variant->id,
            'quantity' => 3,
        ]);
        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'user_id' => $retailer->id,
            'status' => PaymentStatus::PAID->value,
        ]);

        $variant->refresh();
        $this->assertSame($initialStock - 3, $variant->stock);

        Notification::assertSentTo(
            $retailer,
            OrderUpdatedNotification::class,
            fn ($notification) => $notification->event === 'created'
                && $notification->order->id === $order->id
        );
    }

    public function test_non_admin_cannot_create_order_via_admin_route(): void
    {
        $retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $variant = ProductVariant::firstOrFail();

        $this->actingAs($this->customer)
            ->post(route('admin.orders.store'), [
                'user_id' => $retailer->id,
                'items' => [['variant_id' => $variant->id, 'quantity' => 1]],
            ])
            ->assertForbidden();
    }

    public function test_admin_create_order_allows_negative_stock(): void
    {
        Notification::fake();

        $retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $variant = ProductVariant::firstOrFail();
        $variant->update(['stock' => 2]);

        $this->actingAs($this->admin)
            ->post(route('admin.orders.store'), [
                'user_id' => $retailer->id,
                'items' => [['variant_id' => $variant->id, 'quantity' => 5]],
            ])
            ->assertRedirect();

        $this->assertSame(-3, $variant->fresh()->stock);
    }

    public function test_admin_quick_bill_creates_order_and_invoice_and_redirects_to_invoice(): void
    {
        Notification::fake();

        $retailer = User::where('email', 'retailer@newbie.com')->firstOrFail();
        $variant = ProductVariant::where('stock', '>=', 2)->firstOrFail();

        $response = $this->actingAs($this->admin)->post(route('admin.orders.store'), [
            'user_id' => $retailer->id,
            'items' => [['variant_id' => $variant->id, 'quantity' => 2]],
            'delivery_fee' => 0,
            'status' => OrderStatus::DELIVERED->value,
            'payment_status' => PaymentStatus::PAID->value,
            'payment_method' => PaymentMethod::COD->value,
            'quick_bill' => true,
        ]);

        $order = Order::latest('id')->firstOrFail();
        $response->assertRedirect(route('admin.orders.invoice', $order->id));

        $this->assertDatabaseHas('invoices', [
            'order_id' => $order->id,
            'invoice_number' => 'INV-'.$order->order_number,
        ]);
    }
}
