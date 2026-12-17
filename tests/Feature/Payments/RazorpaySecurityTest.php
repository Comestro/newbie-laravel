<?php

namespace Tests\Feature\Payments;

use App\Enums\PaymentPurpose;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Address;
use App\Models\Category;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use App\Models\Setting;
use App\Models\User;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RazorpaySecurityTest extends TestCase
{
    use RefreshDatabase;

    private PayLaterService $payLater;

    private PaymentService $paymentService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->payLater = app(PayLaterService::class);
        $this->paymentService = app(PaymentService::class);

        config([
            'services.razorpay.key' => 'rzp_test_key',
            'services.razorpay.secret' => 'rzp_test_secret',
            'services.razorpay.webhook_secret' => 'whsec_test_secret',
        ]);

        Setting::setValue('membership_required_customer', '0');
        Setting::setValue('membership_required_retailer', '0');
        Setting::setValue('membership_fee', '49');
        Setting::setValue('membership_bonus_points', '5000');
        Setting::setValue('points_per_rupee', '100');
        Setting::setValue('delivery_charge_enabled', '0');
    }

    private function sign(string $orderId, string $paymentId): string
    {
        return hash_hmac('sha256', "{$orderId}|{$paymentId}", 'rzp_test_secret');
    }

    private function webhookCall(array $body)
    {
        $raw = json_encode($body);
        $sig = hash_hmac('sha256', $raw, 'whsec_test_secret');

        return $this->call('POST', '/webhooks/razorpay', [], [], [], [
            'HTTP_X-Razorpay-Signature' => $sig,
            'CONTENT_TYPE' => 'application/json',
        ], $raw);
    }

    private function createVariant(int $stock = 10, float $retailPrice = 100, float $bulkPrice = 80): ProductVariant
    {
        $category = Category::create([
            'name' => 'Dairy',
            'slug' => 'dairy-'.uniqid(),
            'is_active' => true,
        ]);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Fresh Milk',
            'slug' => 'fresh-milk-'.uniqid(),
            'is_active' => true,
        ]);

        return ProductVariant::create([
            'product_id' => $product->id,
            'variant_name' => '1L',
            'unit_size' => '1L',
            'sku' => 'MILK-'.uniqid(),
            'retail_price' => $retailPrice,
            'mrp' => $retailPrice,
            'bulk_price' => $bulkPrice,
            'min_bulk_qty' => 2,
            'stock' => $stock,
            'status' => 'active',
        ]);
    }

    public function test_missing_payment_intent_is_rejected_across_all_flows(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_missing_1' => Http::response([
                'id' => 'pay_missing_1',
                'order_id' => 'ord_missing_1',
                'amount' => 50000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        $sig = $this->sign('ord_missing_1', 'pay_missing_1');

        // Pay Later verify without intent
        $this->actingAs($user)->post('/pay-later/razorpay-verify', [
            'razorpay_order_id' => 'ord_missing_1',
            'razorpay_payment_id' => 'pay_missing_1',
            'razorpay_signature' => $sig,
        ])->assertSessionHas('error');

        // Loyalty top-up verify without intent
        $this->actingAs($user)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_missing_1',
            'razorpay_payment_id' => 'pay_missing_1',
            'razorpay_signature' => $sig,
        ])->assertSessionHas('error');

        // Membership verify without intent
        $this->actingAs($user)->post(route('loyalty.membership.verify'), [
            'razorpay_order_id' => 'ord_missing_1',
            'razorpay_payment_id' => 'pay_missing_1',
            'razorpay_signature' => $sig,
        ])->assertSessionHas('error');

        $this->assertEquals(0, $user->fresh()->loyalty_points);
        $this->assertFalse($user->fresh()->is_member);
        $this->assertEquals(0, Payment::count());
    }

    public function test_incorrect_amount_currency_owner_purpose_signature_and_uncaptured_payment_are_rejected(): void
    {
        $owner = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);
        $attacker = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        $this->paymentService->createRazorpayIntent(
            userId: $owner->id,
            purpose: PaymentPurpose::LOYALTY_TOPUP,
            expectedAmountPaise: 50000, // ₹500
            gatewayOrderId: 'ord_sec_1',
            currency: 'INR',
        );

        // 1. Invalid signature
        $this->actingAs($owner)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_sec_1',
            'razorpay_payment_id' => 'pay_sec_1',
            'razorpay_signature' => 'bad_sig',
        ])->assertSessionHas('error');

        // Re-seed pending intent for next checks
        Payment::where('gateway_order_id', 'ord_sec_1')->update(['status' => PaymentStatus::PENDING]);

        // 2. Incorrect owner
        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_sec_1' => Http::response([
                'id' => 'pay_sec_1',
                'order_id' => 'ord_sec_1',
                'amount' => 50000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);
        $this->actingAs($attacker)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_sec_1',
            'razorpay_payment_id' => 'pay_sec_1',
            'razorpay_signature' => $this->sign('ord_sec_1', 'pay_sec_1'),
        ])->assertSessionHas('error');

        // 3. Incorrect purpose (loyalty intent replayed on membership endpoint)
        $this->actingAs($owner)->post(route('loyalty.membership.verify'), [
            'razorpay_order_id' => 'ord_sec_1',
            'razorpay_payment_id' => 'pay_sec_1',
            'razorpay_signature' => $this->sign('ord_sec_1', 'pay_sec_1'),
        ])->assertSessionHas('error');

        // 4. Uncaptured payment
        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_uncaptured' => Http::response([
                'id' => 'pay_uncaptured',
                'order_id' => 'ord_sec_1',
                'amount' => 50000,
                'currency' => 'INR',
                'status' => 'authorized',
            ], 200),
        ]);
        $this->actingAs($owner)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_sec_1',
            'razorpay_payment_id' => 'pay_uncaptured',
            'razorpay_signature' => $this->sign('ord_sec_1', 'pay_uncaptured'),
        ])->assertSessionHas('error');

        // 5. Incorrect amount (paid ₹10 instead of ₹500)
        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_low_amt' => Http::response([
                'id' => 'pay_low_amt',
                'order_id' => 'ord_sec_1',
                'amount' => 1000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);
        $this->actingAs($owner)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_sec_1',
            'razorpay_payment_id' => 'pay_low_amt',
            'razorpay_signature' => $this->sign('ord_sec_1', 'pay_low_amt'),
        ])->assertSessionHas('error');

        // 6. Incorrect currency
        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_usd' => Http::response([
                'id' => 'pay_usd',
                'order_id' => 'ord_sec_1',
                'amount' => 50000,
                'currency' => 'USD',
                'status' => 'captured',
            ], 200),
        ]);
        $this->actingAs($owner)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_sec_1',
            'razorpay_payment_id' => 'pay_usd',
            'razorpay_signature' => $this->sign('ord_sec_1', 'pay_usd'),
        ])->assertSessionHas('error');

        $this->assertEquals(0, $owner->fresh()->loyalty_points);
        $this->assertEquals(0, $attacker->fresh()->loyalty_points);
    }

    public function test_payment_replay_across_different_purposes_and_duplicate_gateway_payment_are_blocked(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        $this->paymentService->createRazorpayIntent(
            userId: $user->id,
            purpose: PaymentPurpose::LOYALTY_TOPUP,
            expectedAmountPaise: 4900,
            gatewayOrderId: 'ord_topup_replay',
        );
        $this->paymentService->createRazorpayIntent(
            userId: $user->id,
            purpose: PaymentPurpose::MEMBERSHIP_PURCHASE,
            expectedAmountPaise: 4900,
            gatewayOrderId: 'ord_mem_replay',
        );

        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_shared_1' => Http::response([
                'id' => 'pay_shared_1',
                'order_id' => 'ord_topup_replay',
                'amount' => 4900,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        // Capture for Loyalty Topup
        $this->actingAs($user)->post(route('loyalty.topup.verify'), [
            'razorpay_order_id' => 'ord_topup_replay',
            'razorpay_payment_id' => 'pay_shared_1',
            'razorpay_signature' => $this->sign('ord_topup_replay', 'pay_shared_1'),
        ])->assertRedirect();

        $this->assertEquals(4900, $user->fresh()->loyalty_points);

        // Replay same gateway_payment_id against membership intent -> must fail
        $this->actingAs($user)->post(route('loyalty.membership.verify'), [
            'razorpay_order_id' => 'ord_mem_replay',
            'razorpay_payment_id' => 'pay_shared_1',
            'razorpay_signature' => $this->sign('ord_mem_replay', 'pay_shared_1'),
        ])->assertSessionHas('error');

        $this->assertFalse($user->fresh()->is_member);
    }

    public function test_webhook_before_checkout_completion_does_not_credit_pay_later_and_reconciles_on_callback(): void
    {
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'pay_later_enabled' => true,
            'credit_limit' => 5000,
            'is_member' => true,
            'membership_expires_at' => now()->addMonth(),
        ]);
        $address = Address::create([
            'user_id' => $user->id,
            'label' => 'Home',
            'line1' => '123 Main Rd',
            'city' => 'Purnea',
            'state' => 'Bihar',
            'pincode' => '854301',
            'phone' => '9876543210',
            'is_default' => true,
        ]);
        $variant = $this->createVariant(stock: 5, retailPrice: 100);
        $cart = [[
            'id' => $variant->id,
            'product_id' => $variant->product_id,
            'name' => 'Fresh Milk',
            'unit_size' => '1L',
            'price' => 100,
            'quantity' => 2,
        ]];

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'ord_race_1',
                'amount' => 20000,
                'currency' => 'INR',
            ], 200),
            'https://api.razorpay.com/v1/payments/pay_race_1' => Http::response([
                'id' => 'pay_race_1',
                'order_id' => 'ord_race_1',
                'amount' => 20000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        // 1. User initiates checkout Razorpay order
        $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->postJson(route('checkout.razorpay-order'), ['address_id' => $address->id])
            ->assertOk();

        // 2. Webhook arrives BEFORE checkout.place-order callback
        $this->webhookCall([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_race_1',
                        'order_id' => 'ord_race_1',
                        'amount' => 20000,
                        'currency' => 'INR',
                        'status' => 'captured',
                        'notes' => ['purpose' => 'pay_later_repayment'], // forged/stale note ignored; persisted purpose wins
                    ],
                ],
            ],
        ])->assertOk();

        // Must NOT touch Pay Later balance!
        $this->assertEquals(0.0, $this->payLater->getBalance($user->id));
        $intent = Payment::where('gateway_order_id', 'ord_race_1')->firstOrFail();
        $this->assertEquals(PaymentStatus::PAID, $intent->status);
        $this->assertEquals(PaymentScope::ORDER, $intent->payment_scope);
        $this->assertEquals('CAPTURED_PENDING_ORDER', $intent->reconciliation_status);

        // 3. Duplicate webhook delivery is safe
        $this->webhookCall([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_race_1',
                        'order_id' => 'ord_race_1',
                        'amount' => 20000,
                        'currency' => 'INR',
                        'status' => 'captured',
                    ],
                ],
            ],
        ])->assertOk();

        // 4. Checkout callback completes order creation and reconciles the payment
        $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->post(route('checkout.place-order'), [
                'address_id' => $address->id,
                'payment_method' => 'ONLINE',
                'razorpay_order_id' => 'ord_race_1',
                'razorpay_payment_id' => 'pay_race_1',
                'razorpay_signature' => $this->sign('ord_race_1', 'pay_race_1'),
            ])
            ->assertRedirect();

        $intent->refresh();
        $this->assertNotNull($intent->order_id);
        $this->assertEquals('RECONCILED', $intent->reconciliation_status);
        $this->assertEquals(1, Order::where('user_id', $user->id)->count());
        $this->assertEquals(PaymentStatus::PAID, Order::first()->payment_status);
    }

    public function test_captured_payment_is_preserved_when_order_creation_fails(): void
    {
        $user = User::factory()->create([
            'role' => UserRole::USER,
            'is_member' => true,
            'membership_expires_at' => now()->addMonth(),
        ]);
        $address = Address::create([
            'user_id' => $user->id,
            'label' => 'Home',
            'line1' => '123 Main Rd',
            'city' => 'Purnea',
            'state' => 'Bihar',
            'pincode' => '854301',
            'phone' => '9876543210',
            'is_default' => true,
        ]);
        $variant = $this->createVariant(stock: 5, retailPrice: 100);
        $cart = [[
            'id' => $variant->id,
            'product_id' => $variant->product_id,
            'name' => 'Fresh Milk',
            'unit_size' => '1L',
            'price' => 100,
            'quantity' => 2,
        ]];

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'ord_fail_1',
                'amount' => 20000,
                'currency' => 'INR',
            ], 200),
            'https://api.razorpay.com/v1/payments/pay_fail_1' => Http::response([
                'id' => 'pay_fail_1',
                'order_id' => 'ord_fail_1',
                'amount' => 20000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->postJson(route('checkout.razorpay-order'), ['address_id' => $address->id])
            ->assertOk();

        // Simulate product variant deleted/unavailable right before order placement
        $variant->delete();

        $this->actingAs($user)
            ->withSession(['cart' => $cart])
            ->post(route('checkout.place-order'), [
                'address_id' => $address->id,
                'payment_method' => 'ONLINE',
                'razorpay_order_id' => 'ord_fail_1',
                'razorpay_payment_id' => 'pay_fail_1',
                'razorpay_signature' => $this->sign('ord_fail_1', 'pay_fail_1'),
            ])
            ->assertRedirect(route('checkout'))
            ->assertSessionHas('error');

        $payment = Payment::where('gateway_order_id', 'ord_fail_1')->firstOrFail();
        $this->assertEquals(PaymentStatus::PAID, $payment->status);
        $this->assertNull($payment->order_id);
        $this->assertEquals('NEEDS_ORDER_RECOVERY', $payment->reconciliation_status);
        $this->assertEquals(0, Order::count());
    }

    public function test_successful_retailer_quick_order_and_callback_before_webhook(): void
    {
        $retailer = User::factory()->create([
            'role' => UserRole::RETAILER,
            'is_active' => true,
            'is_member' => true,
            'membership_expires_at' => now()->addMonth(),
        ]);
        RetailerProfile::create([
            'user_id' => $retailer->id,
            'shop_name' => 'Quick Mart',
            'status' => 'APPROVED',
            'approved_at' => now(),
        ]);
        $variant = $this->createVariant(stock: 20, retailPrice: 100, bulkPrice: 80);

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'ord_quick_1',
                'amount' => 16000,
                'currency' => 'INR',
            ], 200),
            'https://api.razorpay.com/v1/payments/pay_quick_1' => Http::response([
                'id' => 'pay_quick_1',
                'order_id' => 'ord_quick_1',
                'amount' => 16000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        $items = [['variant_id' => $variant->id, 'quantity' => 2]];

        $this->actingAs($retailer)
            ->postJson(route('retailer.quick-order.razorpay'), ['items' => $items])
            ->assertOk()
            ->assertJson(['order_id' => 'ord_quick_1', 'amount' => 16000]);

        // Callback before webhook
        $this->actingAs($retailer)
            ->post(route('retailer.quick-order.store'), [
                'items' => $items,
                'payment_method' => 'ONLINE',
                'razorpay_order_id' => 'ord_quick_1',
                'razorpay_payment_id' => 'pay_quick_1',
                'razorpay_signature' => $this->sign('ord_quick_1', 'pay_quick_1'),
            ])
            ->assertRedirect(route('retailer.orders'));

        // Webhook arrives AFTER callback -> idempotent
        $this->webhookCall([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_quick_1',
                        'order_id' => 'ord_quick_1',
                        'amount' => 16000,
                        'currency' => 'INR',
                        'status' => 'captured',
                    ],
                ],
            ],
        ])->assertOk();

        $payment = Payment::where('gateway_order_id', 'ord_quick_1')->firstOrFail();
        $this->assertEquals(PaymentPurpose::QUICK_ORDER, $payment->purpose);
        $this->assertEquals(PaymentScope::ORDER, $payment->payment_scope);
        $this->assertEquals('RECONCILED', $payment->reconciliation_status);
        $this->assertEquals(1, Order::where('user_id', $retailer->id)->count());
        $this->assertEquals(0.0, $this->payLater->getBalance($retailer->id));
    }

    public function test_concurrent_payment_verification_is_idempotent(): void
    {
        $user = User::factory()->create(['role' => UserRole::USER, 'pay_later_enabled' => true, 'credit_limit' => 5000]);

        $this->paymentService->createRazorpayIntent(
            userId: $user->id,
            purpose: PaymentPurpose::LOYALTY_TOPUP,
            expectedAmountPaise: 10000, // ₹100
            gatewayOrderId: 'ord_conc_1',
        );

        Http::fake([
            'https://api.razorpay.com/v1/payments/pay_conc_1' => Http::response([
                'id' => 'pay_conc_1',
                'order_id' => 'ord_conc_1',
                'amount' => 10000,
                'currency' => 'INR',
                'status' => 'captured',
            ], 200),
        ]);

        $sig = $this->sign('ord_conc_1', 'pay_conc_1');
        $p1 = $this->paymentService->verifyAndCaptureRazorpayPayment('ord_conc_1', 'pay_conc_1', $sig, $user->id, PaymentPurpose::LOYALTY_TOPUP);
        $p2 = $this->paymentService->verifyAndCaptureRazorpayPayment('ord_conc_1', 'pay_conc_1', $sig, $user->id, PaymentPurpose::LOYALTY_TOPUP);

        $this->assertEquals($p1->id, $p2->id);
        $this->assertEquals(10000, $user->fresh()->loyalty_points); // credited exactly once
    }
}
