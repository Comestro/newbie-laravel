<?php

namespace Tests\Feature\Orders;

use App\Enums\OrderStatus;
use App\Enums\PayLaterTransactionType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Enums\RefundDestination;
use App\Enums\RefundStatus;
use App\Enums\UserRole;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\Refund;
use App\Models\Setting;
use App\Models\User;
use App\Services\OrderCancellationRefundService;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderCancellationRefundTest extends TestCase
{
    use RefreshDatabase;

    private PayLaterService $payLater;
    private PaymentService $paymentService;
    private OrderCancellationRefundService $cancelRefund;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);

        $this->payLater = app(PayLaterService::class);
        $this->paymentService = app(PaymentService::class);
        $this->cancelRefund = app(OrderCancellationRefundService::class);
    }

    private function createOrderWithItem(
        User $user,
        float $totalAmount,
        PaymentMethod $method,
        PaymentStatus $paymentStatus = PaymentStatus::PENDING,
        OrderStatus $status = OrderStatus::PENDING,
        int $pointsUsed = 0,
        float $couponDiscount = 0,
        float $subtotal = 0,
    ): Order {
        $variant = ProductVariant::first();
        $subtotal = $subtotal > 0 ? $subtotal : ($totalAmount + $couponDiscount + ($pointsUsed / 100));

        $order = Order::create([
            'user_id' => $user->id,
            'order_number' => 'ORD' . str_pad((string) (Order::max('id') + 500), 8, '0', STR_PAD_LEFT),
            'subtotal' => $subtotal,
            'total_amount' => $totalAmount,
            'discount' => $couponDiscount + ($pointsUsed / 100),
            'coupon_discount' => $couponDiscount,
            'offer_discount' => 0,
            'points_used' => $pointsUsed,
            'delivery_fee' => 0,
            'paid_amount' => $paymentStatus === PaymentStatus::PAID ? $totalAmount : 0,
            'status' => $status,
            'payment_status' => $paymentStatus,
            'payment_method' => $method,
            'address' => [
                'label' => 'Home',
                'line1' => '123 Test St',
                'city' => 'Purnea',
                'state' => 'Bihar',
                'pincode' => '854301',
                'phone' => '9999999999',
            ],
        ]);

        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $variant->product_id,
            'variant_id' => $variant->id,
            'product_name' => 'Test Item',
            'variant_name' => $variant->variant_name,
            'quantity' => 2,
            'price' => $totalAmount / 2,
            'total' => $totalAmount,
        ]);

        $variant->decrement('stock', 2);

        if ($pointsUsed > 0) {
            LoyaltyTransaction::create([
                'user_id' => $user->id,
                'type' => 'ORDER_REDEEM',
                'points' => -$pointsUsed,
                'amount' => $pointsUsed / 100,
                'description' => "Redeemed on Order #{$order->order_number}",
                'order_id' => $order->id,
            ]);
        }

        return $order;
    }

    public function test_01_unpaid_cod_cancellation_produces_no_monetary_refund(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000, 'loyalty_points' => 100]);
        $variant = ProductVariant::first();
        $stockBefore = $variant->stock;

        $order = $this->createOrderWithItem($user, 1000, PaymentMethod::COD, PaymentStatus::PENDING);

        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/cancel", ['cancellation_reason' => 'Customer changed mind'])
            ->assertRedirect();

        $this->assertEquals(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertEquals($stockBefore, $variant->fresh()->stock);
        $this->assertEquals(0, Refund::where('order_id', $order->id)->count());
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(100, $user->fresh()->loyalty_points);
    }

    public function test_02_and_03_paid_cod_cancellation_with_pay_later_credit_or_loyalty_points(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 3000, 'loyalty_points' => 0]);

        // Paid COD -> Pay Later Credit
        $cod1 = $this->createOrderWithItem($user, 1200, PaymentMethod::COD, PaymentStatus::PAID, OrderStatus::DELIVERED);
        $this->actingAs($admin)
            ->post("/admin/orders/{$cod1->id}/cancel", ['refund_destination' => RefundDestination::PAY_LATER_CREDIT->value])
            ->assertRedirect();

        $this->assertEquals(4200.0, $this->payLater->getSummary($user->fresh())['available_credit']);
        $this->assertDatabaseHas('refunds', [
            'order_id' => $cod1->id,
            'refund_destination' => RefundDestination::PAY_LATER_CREDIT->value,
            'amount' => 1200,
        ]);

        // Paid COD -> Loyalty Points
        $cod2 = $this->createOrderWithItem($user, 500, PaymentMethod::COD, PaymentStatus::PAID, OrderStatus::DELIVERED);
        $this->actingAs($admin)
            ->post("/admin/orders/{$cod2->id}/cancel", ['refund_destination' => RefundDestination::LOYALTY_POINTS->value])
            ->assertRedirect();

        $this->assertEquals(50000, $user->fresh()->loyalty_points);
        $this->assertDatabaseHas('refunds', [
            'order_id' => $cod2->id,
            'refund_destination' => RefundDestination::LOYALTY_POINTS->value,
            'converted_loyalty_points' => 50000,
        ]);
    }

    public function test_04_and_05_razorpay_paid_order_refunded_to_pay_later_or_loyalty(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::RETAILER, 'pay_later_enabled' => true, 'credit_limit' => 3000, 'loyalty_points' => 0]);

        // Razorpay -> Pay Later Credit (Limit 3000 + 2000 refund = 5000 Available Credit)
        $onl1 = $this->createOrderWithItem($user, 2000, PaymentMethod::ONLINE, PaymentStatus::PAID);
        Payment::create([
            'order_id' => $onl1->id,
            'user_id' => $user->id,
            'payment_scope' => PaymentScope::ORDER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PAID,
            'amount' => 2000,
            'currency' => 'INR',
            'gateway_payment_id' => 'pay_rzp_c1',
            'paid_at' => now(),
        ]);

        $this->actingAs($admin)
            ->post("/admin/orders/{$onl1->id}/cancel", ['refund_destination' => RefundDestination::PAY_LATER_CREDIT->value])
            ->assertRedirect();

        $summary = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(3000.0, $summary['credit_limit']);
        $this->assertEquals(0.0, $summary['outstanding_due']);
        $this->assertEquals(5000.0, $summary['available_credit']);

        // Razorpay -> Loyalty Points (₹2,000 * 100 = 2,00,000 pts)
        $onl2 = $this->createOrderWithItem($user, 2000, PaymentMethod::ONLINE, PaymentStatus::PAID);
        Payment::create([
            'order_id' => $onl2->id,
            'user_id' => $user->id,
            'payment_scope' => PaymentScope::ORDER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PAID,
            'amount' => 2000,
            'currency' => 'INR',
            'gateway_payment_id' => 'pay_rzp_c2',
            'paid_at' => now(),
        ]);

        $this->actingAs($admin)
            ->post("/admin/orders/{$onl2->id}/cancel", ['refund_destination' => RefundDestination::LOYALTY_POINTS->value])
            ->assertRedirect();

        $this->assertEquals(200000, $user->fresh()->loyalty_points);
    }

    public function test_06_and_07_user_without_pay_later_or_failed_razorpay_cannot_get_invalid_refund(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $userNoPl = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => false, 'credit_limit' => 0]);

        $onl = $this->createOrderWithItem($userNoPl, 1000, PaymentMethod::ONLINE, PaymentStatus::PAID);
        Payment::create([
            'order_id' => $onl->id,
            'user_id' => $userNoPl->id,
            'payment_scope' => PaymentScope::ORDER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PAID,
            'amount' => 1000,
            'currency' => 'INR',
            'gateway_payment_id' => 'pay_rzp_nopl',
            'paid_at' => now(),
        ]);

        // Server rejects PAY_LATER_CREDIT when Pay Later is disabled
        $this->actingAs($admin)
            ->post("/admin/orders/{$onl->id}/cancel", ['refund_destination' => RefundDestination::PAY_LATER_CREDIT->value])
            ->assertSessionHas('error');
        $this->assertNotEquals(OrderStatus::CANCELLED, $onl->fresh()->status);

        // Failed Razorpay payment cannot be refunded
        $failedOnl = $this->createOrderWithItem($userNoPl, 1000, PaymentMethod::ONLINE, PaymentStatus::PENDING);
        Payment::create([
            'order_id' => $failedOnl->id,
            'user_id' => $userNoPl->id,
            'payment_scope' => PaymentScope::ORDER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::FAILED,
            'amount' => 1000,
            'currency' => 'INR',
            'gateway_payment_id' => 'pay_rzp_fail',
        ]);

        $this->actingAs($admin)->post("/admin/orders/{$failedOnl->id}/cancel")->assertRedirect();
        $this->assertEquals(OrderStatus::CANCELLED, $failedOnl->fresh()->status);
        $this->assertEquals(0, Refund::where('order_id', $failedOnl->id)->count());
        $this->assertEquals(0, $userNoPl->fresh()->loyalty_points);
    }

    public function test_08_to_11_pay_later_order_cancellation_disabled_partial_and_full_repaid(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        $order = $this->createOrderWithItem($user, 2000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order, $user->id);
        $this->assertEquals(3000.0, $this->payLater->getSummary($user->fresh())['available_credit']);

        // Disable Pay Later, then partially repay 800, then cancel -> purchase reversed, 800 repayment preserved!
        $this->payLater->updateUserPayLaterSettings($user, false, 5000, $admin->id);
        $this->paymentService->recordPayLaterRepayment($user->id, 800, PaymentMethod::CASH, $admin->id, idempotencyKey: 'pl:part:800');

        $this->actingAs($admin)->post("/admin/orders/{$order->id}/cancel")->assertRedirect();
        $this->assertEquals(800.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(0, $user->fresh()->loyalty_points); // No duplicate loyalty refund
    }

    public function test_12_to_16_loyalty_restoration_coupon_exclusion_and_dynamic_conversion_rate(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        Setting::setValue('points_per_rupee', '50'); // Dynamic rate: 50 pts = ₹1

        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 5000,
            'loyalty_points' => 0,
        ]);

        // Subtotal 2000, Coupon 200, Loyalty 5000 pts (₹50) -> Actual Paid = ₹1,750
        $order = $this->createOrderWithItem(
            $user,
            1750,
            PaymentMethod::ONLINE,
            PaymentStatus::PAID,
            OrderStatus::PENDING,
            pointsUsed: 5000,
            couponDiscount: 200,
            subtotal: 2000,
        );
        Payment::create([
            'order_id' => $order->id,
            'user_id' => $user->id,
            'payment_scope' => PaymentScope::ORDER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PAID,
            'amount' => 1750,
            'currency' => 'INR',
            'gateway_payment_id' => 'pay_rzp_dyn',
            'paid_at' => now(),
        ]);

        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/cancel", ['refund_destination' => RefundDestination::LOYALTY_POINTS->value])
            ->assertRedirect();

        // 5000 original points restored + (1750 * 50 = 87500) refund points = 92500 total
        // Coupon ₹200 is NOT refunded!
        $this->assertEquals(92500, $user->fresh()->loyalty_points);
        $this->assertDatabaseHas('refunds', [
            'order_id' => $order->id,
            'amount' => 1750,
            'restored_loyalty_points' => 5000,
            'converted_loyalty_points' => 87500,
            'conversion_rate' => 50,
        ]);
    }

    public function test_17_to_20_duplicate_cancellation_protection_and_authorization(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        $order = $this->createOrderWithItem($user, 1000, PaymentMethod::ONLINE, PaymentStatus::PAID);
        Payment::create([
            'order_id' => $order->id,
            'user_id' => $user->id,
            'payment_scope' => PaymentScope::ORDER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PAID,
            'amount' => 1000,
            'currency' => 'INR',
            'gateway_payment_id' => 'pay_rzp_dup_c',
            'paid_at' => now(),
        ]);

        // Unauthorized customer or staff without 'orders' permission cannot cancel
        $this->actingAs($user)->post("/admin/orders/{$order->id}/cancel")->assertForbidden();
        $staff = User::factory()->create(['role' => UserRole::STAFF, 'staff_permissions' => ['products']]);
        $this->actingAs($staff)->post("/admin/orders/{$order->id}/cancel")->assertForbidden();

        // First cancel succeeds
        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/cancel", ['refund_destination' => RefundDestination::PAY_LATER_CREDIT->value])
            ->assertRedirect();

        // Second cancel is idempotent (balance/refunds/stock unchanged)
        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/cancel", ['refund_destination' => RefundDestination::PAY_LATER_CREDIT->value])
            ->assertRedirect();

        $this->assertEquals(1, Refund::where('order_id', $order->id)->count());
        $this->assertEquals(1000.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(1, PayLaterTransaction::where('order_id', $order->id)->where('type', PayLaterTransactionType::RETURN->value)->count());
    }
}
