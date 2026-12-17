<?php

namespace Tests\Feature\PayLater;

use App\Enums\OrderStatus;
use App\Enums\PayLaterTransactionType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\LifetimeShoppingService;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PayLaterTest extends TestCase
{
    use RefreshDatabase;

    private PayLaterService $payLater;

    private PaymentService $paymentService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);

        $this->payLater = app(PayLaterService::class);
        $this->paymentService = app(PaymentService::class);
    }

    private function createOrderForUser(
        User $user,
        float $amount,
        PaymentMethod $method = PaymentMethod::PAY_LATER,
        OrderStatus $status = OrderStatus::PENDING,
    ): Order {
        $variant = ProductVariant::first();

        $order = Order::create([
            'user_id' => $user->id,
            'order_number' => 'ORD'.str_pad((string) (Order::max('id') + 100), 8, '0', STR_PAD_LEFT),
            'subtotal' => $amount,
            'total_amount' => $amount,
            'discount' => 0,
            'coupon_discount' => 0,
            'offer_discount' => 0,
            'points_used' => 0,
            'delivery_fee' => 0,
            'paid_amount' => 0,
            'status' => $status,
            'payment_status' => PaymentStatus::PENDING,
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
            'quantity' => 1,
            'price' => $amount,
            'total' => $amount,
        ]);

        return $order;
    }

    public function test_pay_later_disabled_by_default_and_unauthorized_users_blocked(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER]);
        $this->assertFalse((bool) $user->pay_later_enabled);
        $this->assertEquals(0.0, (float) $user->credit_limit);

        $order = $this->createOrderForUser($user, 1000, PaymentMethod::PAY_LATER);

        $this->expectException(\RuntimeException::class);
        $this->payLater->placePayLaterOrder($order, $user->id);
    }

    public function test_admin_can_enable_disable_and_set_credit_limit_and_user_cannot(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER]);

        // User cannot update their own Pay Later settings
        $this->actingAs($user)
            ->post("/admin/pay-later/users/{$user->id}/settings", [
                'pay_later_enabled' => true,
                'credit_limit' => 50000,
            ])
            ->assertForbidden();

        // Admin can enable & set limit
        $this->actingAs($admin)
            ->post("/admin/pay-later/users/{$user->id}/settings", [
                'pay_later_enabled' => true,
                'credit_limit' => 10000,
            ])
            ->assertRedirect();

        $user->refresh();
        $this->assertTrue($user->pay_later_enabled);
        $this->assertEquals(10000.0, (float) $user->credit_limit);

        // Admin can disable without deleting dues
        $this->actingAs($admin)
            ->post("/admin/pay-later/users/{$user->id}/settings", [
                'pay_later_enabled' => false,
                'credit_limit' => 10000,
            ])
            ->assertRedirect();

        $this->assertFalse($user->fresh()->pay_later_enabled);

        // Enabling Pay Later with explicit 0 credit_limit does not silently grant credit
        $freshUser = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => false, 'credit_limit' => 0]);
        $this->actingAs($admin)
            ->post("/admin/pay-later/users/{$freshUser->id}/settings", [
                'pay_later_enabled' => true,
                'credit_limit' => 0,
            ])
            ->assertRedirect();

        $freshUser->refresh();
        $this->assertTrue($freshUser->pay_later_enabled);
        $this->assertEquals(0.0, (float) $freshUser->credit_limit);
    }

    public function test_mandatory_credit_calculation_matrix_and_cod_online_isolation(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        // Initial balance = 0
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));

        // Pay Later order 3000 -> -3000
        $pl1 = $this->createOrderForUser($user, 3000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($pl1, $user->id);
        $this->assertEquals(-3000.0, $this->payLater->getBalance($user->id));

        // COD order 2000 -> still -3000
        $cod = $this->createOrderForUser($user, 2000, PaymentMethod::COD);
        $this->assertEquals(-3000.0, $this->payLater->getBalance($user->id));

        // Online order 4000 -> still -3000
        $online = $this->createOrderForUser($user, 4000, PaymentMethod::ONLINE);
        $this->paymentService->confirmRazorpayPayment($user->id, 4000, 'ord_onl', 'pay_onl', orderId: $online->id);
        $this->assertEquals(-3000.0, $this->payLater->getBalance($user->id));

        // Pay Later order 4000 -> -7000
        $pl2 = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($pl2, $user->id);
        $this->assertEquals(-7000.0, $this->payLater->getBalance($user->id));

        // Admin confirms & delivers Pay Later order -> still -7000 (no double debit!)
        $this->actingAs($admin)->post("/admin/orders/{$pl2->id}/status", ['status' => OrderStatus::CONFIRMED->value]);
        $this->actingAs($admin)->post("/admin/orders/{$pl2->id}/status", ['status' => OrderStatus::DELIVERED->value]);
        $this->assertEquals(-7000.0, $this->payLater->getBalance($user->id));

        // COD payment received -> still -7000
        $this->actingAs($admin)->post("/admin/orders/{$cod->id}/payment-status", ['payment_status' => PaymentStatus::PAID->value]);
        $this->assertEquals(-7000.0, $this->payLater->getBalance($user->id));

        // Pay Later repayment 5000 -> -2000
        $this->paymentService->recordPayLaterRepayment($user->id, 5000, PaymentMethod::CASH, $admin->id, idempotencyKey: 'pl:rep:1');
        $this->assertEquals(-2000.0, $this->payLater->getBalance($user->id));

        // Cancel Pay Later order 4000 -> +2000
        $this->actingAs($admin)->post("/admin/orders/{$pl1->id}/status", ['status' => OrderStatus::CANCELLED->value]);
        $this->assertEquals(1000.0, $this->payLater->getBalance($user->id));
    }

    public function test_pay_later_purchase_limit_enforcement_exact_and_exceeding(): void
    {
        $user = User::factory()->create([
            'role' => UserRole::RETAILER,
            'pay_later_enabled' => true,
            'credit_limit' => 5000,
        ]);

        // Order exceeding limit (6000 > 5000) fails
        $tooBig = $this->createOrderForUser($user, 6000, PaymentMethod::PAY_LATER);
        try {
            $this->payLater->placePayLaterOrder($tooBig, $user->id);
            $this->fail('Expected insufficient Pay Later limit exception.');
        } catch (\RuntimeException $e) {
            $this->assertStringContainsString('Your available Pay Later limit is', $e->getMessage());
        }
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));

        // Order exactly equal to available credit (5000 == 5000) succeeds
        $exact = $this->createOrderForUser($user, 5000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($exact, $user->id);
        $this->assertEquals(-5000.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(0.0, $this->payLater->getSummary($user->fresh())['available_credit']);
    }

    public function test_pending_and_confirmed_cancellation_and_duplicate_cancellation_protection(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $order = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER, OrderStatus::PENDING);
        $this->payLater->placePayLaterOrder($order, $user->id);
        $this->assertEquals(-4000.0, $this->payLater->getBalance($user->id));

        // Cancel pending order restores credit once
        $this->actingAs($admin)->post("/admin/orders/{$order->id}/status", ['status' => OrderStatus::CANCELLED->value]);
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));

        // Duplicate cancel call is idempotent
        $this->payLater->cancelPayLaterOrder($order->fresh(), $admin->id);
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(1, PayLaterTransaction::where('order_id', $order->id)->where('type', PayLaterTransactionType::CANCELLATION->value)->count());
    }

    public function test_advance_payment_applies_only_to_pay_later_not_cod_or_online(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $o1 = $this->createOrderForUser($user, 3000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($o1, $user->id);

        // Repay 5000 -> +2000 advance
        $this->paymentService->recordPayLaterRepayment($user->id, 5000, PaymentMethod::UPI, $admin->id, idempotencyKey: 'pl:adv:1');
        $this->assertEquals(2000.0, $this->payLater->getBalance($user->id));

        // COD order 1000 -> advance remains +2000
        $this->createOrderForUser($user, 1000, PaymentMethod::COD);
        $this->assertEquals(2000.0, $this->payLater->getBalance($user->id));

        // Online order 1500 -> advance remains +2000
        $onl = $this->createOrderForUser($user, 1500, PaymentMethod::ONLINE);
        $this->paymentService->confirmRazorpayPayment($user->id, 1500, 'ord_onl2', 'pay_onl2', orderId: $onl->id);
        $this->assertEquals(2000.0, $this->payLater->getBalance($user->id));

        // Pay Later order 3000 -> balance becomes -1000 (2000 advance applied!)
        $o2 = $this->createOrderForUser($user, 3000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($o2, $user->id);
        $this->assertEquals(-1000.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(2000.0, (float) $o2->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $o2->fresh()->payment_status);
    }

    public function test_failed_and_duplicate_razorpay_repayment_webhook_protection(): void
    {
        config([
            'services.razorpay.key' => 'rzp_test_key',
            'services.razorpay.secret' => 'rzp_test_secret',
            'services.razorpay.webhook_secret' => 'whsec_test_secret',
        ]);

        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $order = $this->createOrderForUser($user, 3000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order, $user->id);

        // Failed signature does not change balance
        $this->actingAs($user)->post('/pay-later/razorpay-verify', [
            'amount' => 3000,
            'razorpay_order_id' => 'ord_bad',
            'razorpay_payment_id' => 'pay_bad',
            'razorpay_signature' => 'invalid_sig',
        ]);
        $this->assertEquals(-3000.0, $this->payLater->getBalance($user->id));

        // Valid Razorpay repayment + duplicate webhook (with server-side intent & authoritative fetch)
        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'ord_pl_1',
                'amount' => 300000,
                'currency' => 'INR',
            ], 200),
            'https://api.razorpay.com/v1/payments/pay_pl_1' => Http::response([
                'id' => 'pay_pl_1',
                'order_id' => 'ord_pl_1',
                'amount' => 300000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        $this->actingAs($user)->postJson('/pay-later/razorpay-order', ['amount' => 3000])->assertOk();

        $sig = hash_hmac('sha256', 'ord_pl_1|pay_pl_1', 'rzp_test_secret');
        $this->actingAs($user)->post('/pay-later/razorpay-verify', [
            'razorpay_order_id' => 'ord_pl_1',
            'razorpay_payment_id' => 'pay_pl_1',
            'razorpay_signature' => $sig,
        ])->assertRedirect();

        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));

        $payload = json_encode([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_pl_1',
                        'order_id' => 'ord_pl_1',
                        'amount' => 300000,
                        'status' => 'captured',
                        'notes' => ['purpose' => 'pay_later_repayment', 'user_id' => $user->id],
                    ],
                ],
            ],
        ]);
        $whSig = hash_hmac('sha256', $payload, 'whsec_test_secret');

        $this->call('POST', '/webhooks/razorpay', [], [], [], [
            'HTTP_X-Razorpay-Signature' => $whSig,
            'CONTENT_TYPE' => 'application/json',
        ], $payload)->assertOk();

        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(1, PayLaterTransaction::where('user_id', $user->id)->where('type', PayLaterTransactionType::PAYMENT->value)->count());
    }

    public function test_repayment_after_pay_later_disabled_and_limit_reduction_below_dues(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::RETAILER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $o1 = $this->createOrderForUser($user, 6000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($o1, $user->id);

        // Reduce limit below dues (4000 < 6000) -> new purchase blocked, existing dues intact
        $this->payLater->updateUserPayLaterSettings($user, true, 4000, $admin->id);
        $this->assertEquals(-6000.0, $this->payLater->getBalance($user->id));
        $this->assertEquals(0.0, $this->payLater->getSummary($user->fresh())['available_credit']);

        // Disable Pay Later -> user can still repay existing dues
        $this->payLater->updateUserPayLaterSettings($user->fresh(), false, 4000, $admin->id);
        $this->paymentService->recordPayLaterRepayment($user->id, 6000, PaymentMethod::BANK_TRANSFER, $admin->id, idempotencyKey: 'pl:disabled:rep');
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));
    }

    public function test_pay_later_refund_and_payment_reversal_and_loyalty_eligibility(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $order = $this->createOrderForUser($user, 5000, PaymentMethod::PAY_LATER, OrderStatus::DELIVERED);
        $this->payLater->placePayLaterOrder($order, $user->id);

        // Delivered but unpaid Pay Later order is not yet eligible for lifetime shopping
        $lifetime = app(LifetimeShoppingService::class);
        $this->assertFalse($lifetime->isOrderEligible($order->fresh()));

        // Repay 7000 -> order becomes PAID & eligible, +2000 advance
        $payment = $this->paymentService->recordPayLaterRepayment($user->id, 7000, PaymentMethod::CASH, $admin->id, idempotencyKey: 'pl:rfd:pay');
        $this->assertTrue($lifetime->isOrderEligible($order->fresh()));
        $this->assertEquals(2000.0, $this->payLater->getBalance($user->id));

        // Reverse payment -> order becomes PENDING & ineligible, balance returns to -5000
        $this->paymentService->reversePayment($payment, $admin->id, 'Cheque bounced');
        $this->assertEquals(-5000.0, $this->payLater->getBalance($user->id));
        $this->assertFalse($lifetime->isOrderEligible($order->fresh()));
    }

    public function test_authorization_and_staff_pay_later_permissions(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user1 = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);
        $user2 = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        $payment = $this->paymentService->recordPayLaterRepayment($user2->id, 500, PaymentMethod::CASH, $admin->id, idempotencyKey: 'pl:auth:p');

        // IDOR protection & authorized access
        $this->actingAs($user1)->get('/pay-later')->assertOk();
        $this->actingAs($user1)->get('/admin/pay-later')->assertForbidden();
        $this->actingAs($admin)->get("/admin/pay-later/users/{$user2->id}")->assertOk();

        // Staff without pay_later permission blocked; staff with pay_later allowed
        $staff = User::factory()->create(['role' => UserRole::STAFF, 'staff_permissions' => ['orders']]);
        $this->actingAs($staff)->get('/admin/pay-later')->assertForbidden();

        $payLaterStaff = User::factory()->create(['role' => UserRole::STAFF, 'staff_permissions' => ['pay_later']]);
        $this->actingAs($payLaterStaff)->get('/admin/pay-later')->assertOk();
    }

    public function test_available_credit_truth_table_and_excess_payment_order_flow(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();

        $cases = [
            [3000, 0, 0, 3000],
            [3000, 2100, 0, 5100],
            [3000, 5000, 0, 8000],
            [3000, -1000, 1000, 2000],
            [3000, -3000, 3000, 0],
            [3000, -4000, 4000, 0],
            [0, 2000, 0, 2000],
        ];

        foreach ($cases as $idx => [$limit, $balance, $expectedDue, $expectedAvailable]) {
            $u = User::factory()->create([
                'role' => UserRole::USER,
                'pay_later_enabled' => true,
                'credit_limit' => $limit,
            ]);

            if ($balance > 0) {
                $this->payLater->postManualAdjustment(
                    $u->id,
                    PayLaterTransactionType::CREDIT_ADJUSTMENT,
                    $balance,
                    'Test excess',
                    "tt:c:{$idx}",
                );
            } elseif ($balance < 0) {
                $this->payLater->postManualAdjustment(
                    $u->id,
                    PayLaterTransactionType::DEBIT_ADJUSTMENT,
                    abs($balance),
                    'Test due',
                    "tt:d:{$idx}",
                );
            }

            $summary = $this->payLater->getSummary($u->fresh());
            $this->assertEquals((float) $expectedDue, $summary['outstanding_due'], "Due mismatch for case {$idx}");
            $this->assertEquals((float) $expectedAvailable, $summary['available_credit'], "Available credit mismatch for case {$idx}");
        }

        // Mandatory example: Limit 3000, +2100 balance -> 5100 available -> 4000 order -> 1900 due, 1100 available -> cancel -> 0 due, 5100 available
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 3000,
        ]);
        $this->paymentService->recordPayLaterRepayment($user->id, 2100, PaymentMethod::UPI, $admin->id, idempotencyKey: 'tt:ex:2100');

        $s1 = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(3000.0, $s1['credit_limit']);
        $this->assertEquals(0.0, $s1['outstanding_due']);
        $this->assertEquals(5100.0, $s1['available_credit']);

        $order = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order, $user->id);

        $s2 = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(3000.0, $s2['credit_limit']);
        $this->assertEquals(1900.0, $s2['outstanding_due']);
        $this->assertEquals(1100.0, $s2['available_credit']);

        $this->actingAs($admin)->post("/admin/orders/{$order->id}/status", ['status' => OrderStatus::CANCELLED->value]);

        $s3 = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(3000.0, $s3['credit_limit']);
        $this->assertEquals(0.0, $s3['outstanding_due']);
        $this->assertEquals(5100.0, $s3['available_credit']);
    }

    public function test_mandatory_payment_reversal_exceeding_credit_limit_and_fifo_reallocation(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 5000,
        ]);

        // 1. Order 4000
        $order1 = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order1, $user->id);

        // 2. Repayment 3000
        $repayment = $this->paymentService->recordPayLaterRepayment(
            $user->id,
            3000,
            PaymentMethod::UPI,
            $admin->id,
            idempotencyKey: 'rev:test:3000'
        );
        $this->assertEquals(3000.0, (float) $order1->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $order1->fresh()->payment_status);

        // 3. Order 4000
        $order2 = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order2, $user->id);

        // 4. Reverse the 3000 repayment
        $this->paymentService->reversePayment($repayment, $admin->id, 'Bounced UPI');

        $summary = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(5000.0, $summary['credit_limit']);
        $this->assertEquals(8000.0, $summary['outstanding_due']);
        $this->assertEquals(0.0, $summary['available_credit']);
        $this->assertEquals(0.0, (float) $order1->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PENDING, $order1->fresh()->payment_status);
        $this->assertEquals(0.0, (float) $order2->fresh()->paid_amount);

        // Further Pay Later orders must be blocked
        $order3 = $this->createOrderForUser($user, 100, PaymentMethod::PAY_LATER);
        $this->expectException(\RuntimeException::class);
        $this->payLater->placePayLaterOrder($order3, $user->id);
    }

    public function test_fifo_reallocation_on_cancelled_partially_paid_order_and_manual_status_block(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $order1 = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order1, $user->id);
        $order2 = $this->createOrderForUser($user, 4000, PaymentMethod::PAY_LATER);
        $this->payLater->placePayLaterOrder($order2, $user->id);

        $this->paymentService->recordPayLaterRepayment($user->id, 3000, PaymentMethod::CASH, $admin->id, idempotencyKey: 'fifo:cancel:1');
        $this->assertEquals(3000.0, (float) $order1->fresh()->paid_amount);
        $this->assertEquals(0.0, (float) $order2->fresh()->paid_amount);

        // Cancel order1 -> released 3000 must reallocate FIFO to order2
        $this->actingAs($admin)->post("/admin/orders/{$order1->id}/status", ['status' => OrderStatus::CANCELLED->value]);
        $this->assertEquals(3000.0, (float) $order2->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $order2->fresh()->payment_status);

        // Admin cannot manually override payment_status on PAY_LATER orders
        $this->actingAs($admin)
            ->post("/admin/orders/{$order2->id}/payment-status", ['payment_status' => PaymentStatus::PAID->value])
            ->assertSessionHas('error');
        $this->assertEquals(PaymentStatus::PARTIAL, $order2->fresh()->payment_status);
    }

    public function test_razorpay_payment_replay_across_orders_is_blocked(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER]);
        $order1 = $this->createOrderForUser($user, 500, PaymentMethod::ONLINE);
        $order2 = $this->createOrderForUser($user, 2000, PaymentMethod::ONLINE);

        $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: 500,
            gatewayOrderId: 'order_replay_1',
            gatewayPaymentId: 'pay_replay_1',
            gatewaySignature: 'sig_1',
            orderId: $order1->id,
        );

        $this->expectException(\RuntimeException::class);
        $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: 2000,
            gatewayOrderId: 'order_replay_1',
            gatewayPaymentId: 'pay_replay_1',
            gatewaySignature: 'sig_1',
            orderId: $order2->id,
        );
    }
}
