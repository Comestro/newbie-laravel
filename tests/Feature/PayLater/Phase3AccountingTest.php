<?php

namespace Tests\Feature\PayLater;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\OrderUpdatedNotification;
use App\Services\FinancialReconciliationService;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class Phase3AccountingTest extends TestCase
{
    use RefreshDatabase;

    private PayLaterService $payLater;

    private PaymentService $paymentService;

    private FinancialReconciliationService $reconciliation;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->payLater = app(PayLaterService::class);
        $this->paymentService = app(PaymentService::class);
        $this->reconciliation = app(FinancialReconciliationService::class);
        $this->admin = User::factory()->create(['role' => UserRole::ADMIN]);
    }

    private function createPayLaterOrder(User $user, float $amount): Order
    {
        $order = Order::create([
            'user_id' => $user->id,
            'order_number' => 'ORD'.str_pad((string) random_int(1, 99999999), 8, '0', STR_PAD_LEFT),
            'total_amount' => $amount,
            'paid_amount' => 0,
            'subtotal' => $amount,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::PAY_LATER,
            'address' => ['line1' => 'Test'],
        ]);

        $this->payLater->placePayLaterOrder($order, $user->id);

        return $order->fresh();
    }

    public function test_mandatory_settlement_pool_regression_credit_and_debit_adjustments(): void
    {
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $orderA = $this->createPayLaterOrder($user, 3000);
        $orderB = $this->createPayLaterOrder($user, 2000);

        $s0 = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(5000.0, $s0['outstanding_due']);
        $this->assertEquals(5000.0, $s0['available_credit']);

        // Reduce Order A from 3000 to 1000 -> Credit adjustment must NOT mark orders paid
        $orderA->update(['total_amount' => 1000, 'subtotal' => 1000]);
        $this->payLater->adjustPayLaterOrder($orderA->fresh(), 3000, 1000, $this->admin->id);

        $s1 = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(3000.0, $s1['outstanding_due']);
        $this->assertEquals(7000.0, $s1['available_credit']);
        $this->assertEquals(0.0, (float) $orderA->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PENDING, $orderA->fresh()->payment_status);
        $this->assertEquals(0.0, (float) $orderB->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PENDING, $orderB->fresh()->payment_status);

        // Increase Order A from 1000 to 2000 -> Debit adjustment
        $orderA->update(['total_amount' => 2000, 'subtotal' => 2000]);
        $this->payLater->adjustPayLaterOrder($orderA->fresh(), 1000, 2000, $this->admin->id);

        $s2 = $this->payLater->getSummary($user->fresh());
        $this->assertEquals(4000.0, $s2['outstanding_due']);
        $this->assertEquals(6000.0, $s2['available_credit']);
        $this->assertEquals(PaymentStatus::PENDING, $orderA->fresh()->payment_status);
        $this->assertEquals(PaymentStatus::PENDING, $orderB->fresh()->payment_status);
        $this->assertTrue($this->reconciliation->reconcile()['is_balanced']);
    }

    public function test_mandatory_fifo_reallocation_after_cancellation_and_excess_payments(): void
    {
        $user = User::factory()->create([
            'role' => UserRole::RETAILER,
            'pay_later_enabled' => true,
            'credit_limit' => 10000,
        ]);

        $orderA = $this->createPayLaterOrder($user, 2000);
        $orderB = $this->createPayLaterOrder($user, 3000);
        $orderC = $this->createPayLaterOrder($user, 1000);

        $this->paymentService->recordPayLaterRepayment($user->id, 3000, PaymentMethod::UPI, $this->admin->id, idempotencyKey: 'p3:fifo:1');

        $this->assertEquals(2000.0, (float) $orderA->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PAID, $orderA->fresh()->payment_status);
        $this->assertEquals(1000.0, (float) $orderB->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $orderB->fresh()->payment_status);
        $this->assertEquals(0.0, (float) $orderC->fresh()->paid_amount);
        $this->assertEquals(3000.0, $this->payLater->getSummary($user->fresh())['outstanding_due']);

        // Cancel Order A -> Order B becomes fully settled at 3000, Order C remains 1000 due
        $this->actingAs($this->admin)->post("/admin/orders/{$orderA->id}/cancel", [
            'cancellation_reason' => 'Retailer requested',
        ])->assertRedirect();

        $this->assertEquals(OrderStatus::CANCELLED, $orderA->fresh()->status);
        $this->assertEquals(3000.0, (float) $orderB->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PAID, $orderB->fresh()->payment_status);
        $this->assertEquals(0.0, (float) $orderC->fresh()->paid_amount);
        $this->assertEquals(PaymentStatus::PENDING, $orderC->fresh()->payment_status);
        $this->assertEquals(1000.0, $this->payLater->getSummary($user->fresh())['outstanding_due']);

        // Mandatory Excess Payment scenario: Limit 5000, Repayment 2000 -> Available 7000 -> Order 3000 -> Cancel
        $u2 = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);
        $this->paymentService->recordPayLaterRepayment($u2->id, 2000, PaymentMethod::CASH, $this->admin->id, idempotencyKey: 'p3:exc:1');

        $this->assertEquals(7000.0, $this->payLater->getSummary($u2->fresh())['available_credit']);
        $o3 = $this->createPayLaterOrder($u2, 3000);
        $this->assertEquals(2000.0, (float) $o3->paid_amount);
        $this->assertEquals(PaymentStatus::PARTIAL, $o3->payment_status);
        $this->assertEquals(1000.0, $this->payLater->getSummary($u2->fresh())['outstanding_due']);
        $this->assertEquals(4000.0, $this->payLater->getSummary($u2->fresh())['available_credit']);

        $this->actingAs($this->admin)->post("/admin/orders/{$o3->id}/cancel")->assertRedirect();
        $this->assertEquals(0.0, $this->payLater->getSummary($u2->fresh())['outstanding_due']);
        $this->assertEquals(7000.0, $this->payLater->getSummary($u2->fresh())['available_credit']);
        $this->assertTrue($this->reconciliation->reconcile()['is_balanced']);
    }

    public function test_cod_payment_recording_creates_payment_record_and_prevents_duplicates(): void
    {
        $customer = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);
        $codOrder = Order::create([
            'user_id' => $customer->id,
            'order_number' => 'ORD00001234',
            'total_amount' => 750,
            'paid_amount' => 0,
            'subtotal' => 750,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::COD,
            'address' => ['line1' => 'Test'],
        ]);

        // Mark COD paid twice
        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $codOrder), [
            'payment_status' => PaymentStatus::PAID->value,
        ])->assertRedirect();

        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $codOrder), [
            'payment_status' => PaymentStatus::PAID->value,
        ])->assertRedirect();

        $this->assertEquals(1, Payment::where('order_id', $codOrder->id)->where('status', PaymentStatus::PAID->value)->count());
        $payment = Payment::where('order_id', $codOrder->id)->firstOrFail();
        $this->assertEquals(750.0, (float) $payment->amount);
        $this->assertEquals(PaymentMethod::COD, $payment->method);
        $this->assertNotNull($payment->receipt_number);
        $this->assertEquals(0.0, $this->payLater->getBalance($customer->id));
        $this->assertTrue($this->reconciliation->reconcile()['is_balanced']);
    }

    public function test_loyalty_double_credit_race_condition_and_cancellation_notification_previous_status(): void
    {
        Notification::fake();
        Setting::setValue('earn_points_on_order', '1');
        Setting::setValue('points_per_100_rupees', '5');

        $customer = User::factory()->create(['role' => UserRole::USER, 'loyalty_points' => 0]);
        $order = Order::create([
            'user_id' => $customer->id,
            'order_number' => 'ORD00005678',
            'total_amount' => 500,
            'paid_amount' => 500,
            'subtotal' => 500,
            'status' => OrderStatus::CONFIRMED,
            'confirmed_at' => now(),
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
            'address' => ['line1' => 'Test'],
        ]);
        LoyaltyTransaction::recordPendingOrderEarn($customer->id, $order->id, $order->order_number, 500);

        // Repeated/concurrent DELIVERED transitions credit points exactly once
        $this->actingAs($this->admin)->post(route('admin.orders.status', $order), ['status' => OrderStatus::DELIVERED->value]);
        $this->actingAs($this->admin)->post(route('admin.orders.status', $order), ['status' => OrderStatus::DELIVERED->value]);

        $this->assertEquals(25, $customer->fresh()->loyalty_points);
        $this->assertEquals(1, LoyaltyTransaction::where('order_id', $order->id)->where('type', 'ORDER_EARN')->count());

        // Cancel a CONFIRMED order -> notification previousStatus must be CONFIRMED, not PENDING
        $confirmedOrder = Order::create([
            'user_id' => $customer->id,
            'order_number' => 'ORD00005679',
            'total_amount' => 400,
            'paid_amount' => 0,
            'subtotal' => 400,
            'status' => OrderStatus::CONFIRMED,
            'confirmed_at' => now(),
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::COD,
            'address' => ['line1' => 'Test'],
        ]);

        $this->actingAs($this->admin)->post(route('admin.orders.cancel', $confirmedOrder), [
            'cancellation_reason' => 'Stock issue',
        ])->assertRedirect();

        Notification::assertSentTo($customer, OrderUpdatedNotification::class, function (OrderUpdatedNotification $n) use ($confirmedOrder) {
            return $n->order->id === $confirmedOrder->id && $n->previousValue === OrderStatus::CONFIRMED->value;
        });
    }

    public function test_reconciliation_detects_historical_cod_paid_without_payment_record(): void
    {
        $customer = User::factory()->create(['role' => UserRole::USER]);
        Order::create([
            'user_id' => $customer->id,
            'order_number' => 'ORD00009998',
            'total_amount' => 300,
            'paid_amount' => 300,
            'subtotal' => 300,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::COD,
            'address' => ['line1' => 'Test'],
        ]);

        $report = $this->reconciliation->reconcile();
        $this->assertFalse($report['is_balanced']);
        $this->assertEquals(1, $report['cod_missing_payments_count']);
        $this->assertEquals('COD_PAID_WITHOUT_PAYMENT_RECORD', $report['issues'][0]['type']);
    }
}
