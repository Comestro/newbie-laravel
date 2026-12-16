<?php

namespace Tests\Feature\Finance;

use App\Enums\AccountTransactionType;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\AccountTransaction;
use App\Models\Address;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\ProductVariant;
use App\Models\Refund;
use App\Models\User;
use App\Services\AccountLedgerService;
use App\Services\LifetimeShoppingService;
use App\Services\OrderFinancialService;
use App\Services\PaymentAllocationService;
use App\Services\PaymentService;
use App\Services\RefundService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AccountLedgerTest extends TestCase
{
    use RefreshDatabase;

    private AccountLedgerService $ledger;
    private OrderFinancialService $orderFinancial;
    private PaymentService $paymentService;
    private PaymentAllocationService $allocations;
    private RefundService $refundService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);

        $this->ledger = app(AccountLedgerService::class);
        $this->orderFinancial = app(OrderFinancialService::class);
        $this->paymentService = app(PaymentService::class);
        $this->allocations = app(PaymentAllocationService::class);
        $this->refundService = app(RefundService::class);
    }

    private function createOrderForUser(User $user, float $amount, OrderStatus $status = OrderStatus::PENDING): Order
    {
        $variant = ProductVariant::first();

        $order = Order::create([
            'user_id' => $user->id,
            'order_number' => 'ORD' . str_pad((string) (Order::max('id') + 100), 8, '0', STR_PAD_LEFT),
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
            'payment_method' => PaymentMethod::COD,
            'delivery_address' => [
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
            'product_variant_id' => $variant->id,
            'product_name' => 'Test Item',
            'variant_name' => $variant->variant_name,
            'quantity' => 1,
            'price' => $amount,
            'total' => $amount,
        ]);

        return $order;
    }

    private function seedBalance(User $user, float $amount, string $key): void
    {
        if ($amount < 0) {
            $this->ledger->postManualAdjustment(
                $user->id,
                AccountTransactionType::DEBIT_ADJUSTMENT,
                abs($amount),
                'Opening test debit',
                $key,
            );
        } elseif ($amount > 0) {
            $this->ledger->postManualAdjustment(
                $user->id,
                AccountTransactionType::CREDIT_ADJUSTMENT,
                $amount,
                'Opening test credit',
                $key,
            );
        }
    }

    public function test_01_pending_order_does_not_affect_balance(): void
    {
        $user = User::where('email', 'user@newbie.com')->first();
        $this->seedBalance($user, -3000, 'seed:t1');

        $order = $this->createOrderForUser($user, 4000, OrderStatus::PENDING);

        $this->assertEquals(OrderStatus::PENDING, $order->status);
        $this->assertEquals(-3000.0, $this->ledger->getBalance($user->id));
        $this->assertFalse($this->ledger->hasOrderPurchasePosting($order->id));
    }

    public function test_02_order_confirmation_posts_single_purchase_debit(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();
        $this->seedBalance($user, -3000, 'seed:t2');

        $order = $this->createOrderForUser($user, 4000, OrderStatus::PENDING);

        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/status", ['status' => OrderStatus::CONFIRMED->value])
            ->assertRedirect();

        $this->assertEquals(-7000.0, $this->ledger->getBalance($user->id));
        $this->assertNotNull($order->fresh()->confirmed_at);

        // Processing, shipping, delivery must NOT create extra debits
        foreach ([OrderStatus::PROCESSING, OrderStatus::SHIPPED, OrderStatus::DELIVERED] as $nextStatus) {
            $this->actingAs($admin)
                ->post("/admin/orders/{$order->id}/status", ['status' => $nextStatus->value])
                ->assertRedirect();
        }

        $this->assertEquals(-7000.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(1, AccountTransaction::where('order_id', $order->id)->where('type', AccountTransactionType::PURCHASE)->count());
    }

    public function test_03_duplicate_confirmation_does_not_double_debit(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();
        $order = $this->createOrderForUser($user, 4000, OrderStatus::PENDING);

        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        $this->orderFinancial->confirmAndPostOrder($order->fresh(), $admin->id);

        $this->assertEquals(-4000.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(1, AccountTransaction::where('order_id', $order->id)->where('type', AccountTransactionType::PURCHASE)->count());
    }

    public function test_04_and_05_partial_payment_and_advance_payment(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();
        $this->seedBalance($user, -7000, 'seed:t4');

        // Test 4: Partial payment of 5000 -> -2000
        $p1 = $this->paymentService->recordOfflinePayment(
            userId: $user->id,
            amount: 5000,
            method: PaymentMethod::CASH,
            recordedBy: $admin->id,
            idempotencyKey: 't4:p1',
        );
        $this->assertEquals(PaymentStatus::PAID, $p1->status);
        $this->assertNotNull($p1->receipt_number);
        $this->assertEquals(-2000.0, $this->ledger->getBalance($user->id));

        // Test 5: Advance payment of 4000 -> +2000
        $p2 = $this->paymentService->recordOfflinePayment(
            userId: $user->id,
            amount: 4000,
            method: PaymentMethod::UPI,
            recordedBy: $admin->id,
            idempotencyKey: 't5:p2',
        );
        $this->assertEquals(PaymentStatus::PAID, $p2->status);
        $this->assertEquals(2000.0, $this->ledger->getBalance($user->id));
    }

    public function test_06_automatic_advance_adjustment_on_confirmation(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER]);

        $this->paymentService->recordOfflinePayment(
            userId: $user->id,
            amount: 2000,
            method: PaymentMethod::CASH,
            recordedBy: $admin->id,
            idempotencyKey: 't6:adv',
        );
        $this->assertEquals(2000.0, $this->ledger->getBalance($user->id));

        $order = $this->createOrderForUser($user, 1500, OrderStatus::PENDING);
        $this->assertEquals(2000.0, $this->ledger->getBalance($user->id));

        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        $order->refresh();

        $this->assertEquals(500.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(1500.0, (float) $order->paid_amount);
        $this->assertEquals(PaymentStatus::PAID, $order->payment_status);
    }

    public function test_07_advance_insufficient_leaves_negative_due_and_partial_settlement(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER]);

        $this->paymentService->recordOfflinePayment(
            userId: $user->id,
            amount: 2000,
            method: PaymentMethod::CASH,
            recordedBy: $admin->id,
            idempotencyKey: 't7:adv',
        );

        $order = $this->createOrderForUser($user, 5000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        $order->refresh();

        $this->assertEquals(-3000.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(2000.0, (float) $order->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $order->payment_status);
    }

    public function test_08_pending_order_cancellation_does_not_change_balance(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();
        $this->seedBalance($user, -3000, 'seed:t8');

        $order = $this->createOrderForUser($user, 4000, OrderStatus::PENDING);

        $this->actingAs($admin)
            ->post("/admin/orders/{$order->id}/status", ['status' => OrderStatus::CANCELLED->value])
            ->assertRedirect();

        $this->assertEquals(OrderStatus::CANCELLED, $order->fresh()->status);
        $this->assertEquals(-3000.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(0, AccountTransaction::where('order_id', $order->id)->count());
    }

    public function test_09_confirmed_order_cancellation_reverses_purchase_once(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();
        $this->seedBalance($user, -3000, 'seed:t9');

        $order = $this->createOrderForUser($user, 4000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        $this->assertEquals(-7000.0, $this->ledger->getBalance($user->id));

        $this->orderFinancial->cancelOrder($order->fresh(), OrderStatus::CONFIRMED, $admin->id);
        $this->assertEquals(-3000.0, $this->ledger->getBalance($user->id));

        // Repeat cancellation must be idempotent
        $this->orderFinancial->cancelOrder($order->fresh(), OrderStatus::CANCELLED, $admin->id);
        $this->assertEquals(-3000.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(1, AccountTransaction::where('order_id', $order->id)->where('type', AccountTransactionType::ORDER_CANCELLATION)->count());
    }

    public function test_10_online_payment_before_confirmation_and_auto_apply(): void
    {
        config(['services.razorpay.key' => 'rzp_test_key', 'services.razorpay.secret' => 'rzp_test_secret']);

        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER]);
        $order = $this->createOrderForUser($user, 4000, OrderStatus::PENDING);

        $sig = hash_hmac('sha256', 'order_rzp_t10|pay_rzp_t10', 'rzp_test_secret');
        $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: 4000,
            gatewayOrderId: 'order_rzp_t10',
            gatewayPaymentId: 'pay_rzp_t10',
            gatewaySignature: $sig,
            orderId: $order->id,
        );

        // Before confirmation: balance is +4000, order still PENDING
        $this->assertEquals(4000.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(OrderStatus::PENDING, $order->fresh()->status);

        // After confirmation: balance becomes 0, order becomes PAID
        $this->orderFinancial->confirmAndPostOrder($order->fresh(), $admin->id);
        $order->refresh();
        $this->assertEquals(0.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(4000.0, (float) $order->paid_amount);
        $this->assertEquals(PaymentStatus::PAID, $order->payment_status);
    }

    public function test_11_failed_or_pending_payment_does_not_change_balance(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();

        // Pending cheque
        $cheque = $this->paymentService->recordOfflinePayment(
            userId: $user->id,
            amount: 2500,
            method: PaymentMethod::CHEQUE,
            recordedBy: $admin->id,
            idempotencyKey: 't11:cheque',
            confirmImmediately: false,
        );
        $this->assertEquals(PaymentStatus::PENDING, $cheque->status);
        $this->assertEquals(0.0, $this->ledger->getBalance($user->id));

        // Failed Razorpay attempt
        Payment::create([
            'user_id' => $user->id,
            'payment_scope' => PaymentScope::ACCOUNT,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::FAILED,
            'amount' => 1500,
            'currency' => 'INR',
            'gateway_order_id' => 'order_rzp_fail',
            'idempotency_key' => 't11:fail',
        ]);
        $this->assertEquals(0.0, $this->ledger->getBalance($user->id));
    }

    public function test_12_and_13_duplicate_razorpay_verification_and_webhook_are_idempotent(): void
    {
        config([
            'services.razorpay.key' => 'rzp_test_key',
            'services.razorpay.secret' => 'rzp_test_secret',
            'services.razorpay.webhook_secret' => 'whsec_test_secret',
        ]);

        $user = User::factory()->create(['role' => UserRole::USER]);

        $sig = hash_hmac('sha256', 'order_rzp_dup|pay_rzp_dup', 'rzp_test_secret');
        $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: 1200,
            gatewayOrderId: 'order_rzp_dup',
            gatewayPaymentId: 'pay_rzp_dup',
            gatewaySignature: $sig,
        );
        $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: 1200,
            gatewayOrderId: 'order_rzp_dup',
            gatewayPaymentId: 'pay_rzp_dup',
            gatewaySignature: $sig,
        );

        $this->assertEquals(1200.0, $this->ledger->getBalance($user->id));

        // Duplicate webhook event for same payment
        $payload = json_encode([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_rzp_dup',
                        'order_id' => 'order_rzp_dup',
                        'amount' => 120000,
                        'status' => 'captured',
                    ],
                ],
            ],
        ]);
        $whSig = hash_hmac('sha256', $payload, 'whsec_test_secret');

        $this->call('POST', '/webhooks/razorpay', [], [], [], [
            'HTTP_X-Razorpay-Signature' => $whSig,
            'CONTENT_TYPE' => 'application/json',
        ], $payload)->assertOk();

        $this->assertEquals(1200.0, $this->ledger->getBalance($user->id));
        $this->assertEquals(1, AccountTransaction::where('user_id', $user->id)->where('type', AccountTransactionType::PAYMENT)->count());
    }

    public function test_14_and_15_fifo_allocation_and_integrity(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create(['role' => UserRole::USER]);

        $o1 = $this->createOrderForUser($user, 10000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($o1, $admin->id);

        $o2 = $this->createOrderForUser($user, 3000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($o2, $admin->id);

        // First payment 6000 -> o1 becomes PARTIAL (6000 paid)
        $this->paymentService->recordOfflinePayment($user->id, 6000, PaymentMethod::BANK_TRANSFER, $admin->id, idempotencyKey: 't14:p1');
        // Second payment 5000 -> 4000 finishes o1 (PAID), 1000 goes to o2 (PARTIAL)
        $p2 = $this->paymentService->recordOfflinePayment($user->id, 5000, PaymentMethod::BANK_TRANSFER, $admin->id, idempotencyKey: 't14:p2');

        $o1->refresh();
        $o2->refresh();

        $this->assertEquals(10000.0, (float) $o1->paid_amount);
        $this->assertEquals(PaymentStatus::PAID, $o1->payment_status);
        $this->assertEquals(1000.0, (float) $o2->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $o2->payment_status);
        $this->assertEquals(-2000.0, $this->ledger->getBalance($user->id));

        // Integrity check: sum of allocations per payment <= payment amount
        $allocatedFromP2 = $this->allocations->getPaymentAllocatedPaise($p2->id);
        $this->assertEquals(500000, $allocatedFromP2);
    }

    public function test_16_confirmed_order_adjustment_posts_only_difference(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();

        $order = $this->createOrderForUser($user, 2000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        $this->assertEquals(-2000.0, $this->ledger->getBalance($user->id));

        // Increase to 2500 -> +500 debit
        $order->update(['total_amount' => 2500]);
        $this->orderFinancial->adjustConfirmedOrder($order, 2000, 2500, $admin->id);
        $this->assertEquals(-2500.0, $this->ledger->getBalance($user->id));

        // Decrease to 1800 -> +700 credit
        $order->update(['total_amount' => 1800]);
        $this->orderFinancial->adjustConfirmedOrder($order, 2500, 1800, $admin->id);
        $this->assertEquals(-1800.0, $this->ledger->getBalance($user->id));
    }

    public function test_17_monetary_refund_decreases_advance_and_prevents_over_refund(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();

        $order = $this->createOrderForUser($user, 3000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        $this->paymentService->recordOfflinePayment($user->id, 5000, PaymentMethod::CASH, $admin->id, idempotencyKey: 't17:pay');
        $this->assertEquals(2000.0, $this->ledger->getBalance($user->id));

        $this->orderFinancial->cancelOrder($order->fresh(), OrderStatus::CONFIRMED, $admin->id);
        $this->assertEquals(5000.0, $this->ledger->getBalance($user->id));

        // Refund 3000 -> final balance +2000
        $refund = $this->refundService->createAndProcessRefund(
            userId: $user->id,
            amount: 3000,
            refundMethod: 'CASH',
            reason: 'Excess advance return',
            processedBy: $admin->id,
            idempotencyKey: 't17:rfd',
        );
        $this->assertEquals(2000.0, $this->ledger->getBalance($user->id));
        $this->assertNotNull($refund->refund_number);

        // Over-refund (> 2000) must throw
        $this->expectException(\RuntimeException::class);
        $this->refundService->createAndProcessRefund(
            userId: $user->id,
            amount: 2500,
            refundMethod: 'CASH',
            reason: 'Too much',
            processedBy: $admin->id,
        );
    }

    public function test_18_and_19_customer_and_retailer_parity_with_no_credit_limit(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $customer = User::where('role', UserRole::USER->value)->first();
        $retailer = User::where('role', UserRole::RETAILER->value)->first();

        foreach ([$customer, $retailer] as $u) {
            $this->seedBalance($u, -50000, 't19:debt:' . $u->id);
            $order = $this->createOrderForUser($u, 10000, OrderStatus::PENDING);
            $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
            $this->assertEquals(-60000.0, $this->ledger->getBalance($u->id));
        }
    }

    public function test_20_and_21_authorization_and_staff_permissions(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user1 = User::where('email', 'user@newbie.com')->first();
        $retailer = User::where('role', UserRole::RETAILER->value)->first();

        $payment = $this->paymentService->recordOfflinePayment($retailer->id, 1000, PaymentMethod::CASH, $admin->id, idempotencyKey: 't20:pay');

        // User1 cannot view retailer's receipt or admin finance
        $this->actingAs($user1)->get("/my-khata/receipts/{$payment->id}")->assertForbidden();
        $this->actingAs($user1)->get('/admin/finance')->assertForbidden();

        // Staff without 'accounts' permission cannot access admin finance
        $staff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['orders'],
        ]);
        $this->actingAs($staff)->get('/admin/finance')->assertForbidden();
        $this->actingAs($staff)->post('/admin/finance/payments', [
            'user_id' => $user1->id,
            'amount' => 500,
            'method' => 'CASH',
        ])->assertForbidden();

        // Staff with 'accounts' permission CAN view admin finance
        $financeStaff = User::factory()->create([
            'role' => UserRole::STAFF,
            'staff_permissions' => ['accounts'],
        ]);
        $this->actingAs($financeStaff)->get('/admin/finance')->assertOk();
    }

    public function test_22_and_23_loyalty_isolation_and_delivered_settled_rewards(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'loyalty_points' => 0,
        ]);
        $initialPoints = 0;

        // Standalone advance payment must NOT grant loyalty or lifetime spending
        $this->paymentService->recordOfflinePayment($user->id, 5000, PaymentMethod::CASH, $admin->id, idempotencyKey: 't22:adv');
        $this->assertEquals($initialPoints, (int) $user->fresh()->loyalty_points);

        $lifetimeService = app(LifetimeShoppingService::class);
        $this->assertEquals(0.0, $lifetimeService->calculateLifetimeSpending($user));

        // Delivered but UNPAID order is NOT eligible
        $order = $this->createOrderForUser($user, 2000, OrderStatus::PENDING);
        $order->update(['payment_status' => PaymentStatus::PENDING]);
        $this->orderFinancial->confirmAndPostOrder($order, $admin->id);
        // Note: confirmAndPostOrder auto-allocated the 5000 advance! Let's test an unpaid order instead:
        $unpaidOrder = $this->createOrderForUser($user, 10000, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($unpaidOrder, $admin->id);
        $unpaidOrder->update(['status' => OrderStatus::DELIVERED]);

        $this->assertFalse($lifetimeService->isOrderEligible($unpaidOrder->fresh()));

        // Once paid, it becomes eligible
        $this->paymentService->recordOfflinePayment($user->id, 10000, PaymentMethod::CASH, $admin->id, idempotencyKey: 't23:settle');
        $this->assertTrue($lifetimeService->isOrderEligible($unpaidOrder->fresh()));
    }

    public function test_25_financial_reconciliation_matches_running_balance_after(): void
    {
        $admin = User::where('role', UserRole::ADMIN->value)->first();
        $user = User::where('email', 'user@newbie.com')->first();

        $o1 = $this->createOrderForUser($user, 4500.50, OrderStatus::PENDING);
        $this->orderFinancial->confirmAndPostOrder($o1, $admin->id);
        $this->paymentService->recordOfflinePayment($user->id, 6000.00, PaymentMethod::UPI, $admin->id, idempotencyKey: 't25:p1');
        $this->refundService->createAndProcessRefund($user->id, 500.25, 'CASH', 'Partial advance refund', $admin->id, idempotencyKey: 't25:r1');

        $txs = AccountTransaction::where('user_id', $user->id)->orderBy('id')->get();
        $runningPaise = 0;
        foreach ($txs as $tx) {
            $creditPaise = (int) round(((float) $tx->credit) * 100);
            $debitPaise = (int) round(((float) $tx->debit) * 100);
            $runningPaise += $creditPaise - $debitPaise;
            $this->assertEquals(round($runningPaise / 100, 2), (float) $tx->balance_after);
        }

        $sumCredit = (float) $txs->sum('credit');
        $sumDebit = (float) $txs->sum('debit');
        $this->assertEquals(round($sumCredit - $sumDebit, 2), $this->ledger->getBalance($user->id));
    }
}
