<?php

namespace Tests\Feature\Shop;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\LoyaltyLevel;
use App\Models\LoyaltyMilestone;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\Setting;
use App\Models\User;
use App\Services\LifetimeShoppingService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LifetimeShoppingLevelTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        LoyaltyLevel::query()->delete();
        $this->admin = User::where('email', 'admin@newbie.com')->firstOrFail();
    }

    private function createCustomer(string $email = 'level-user@example.com'): User
    {
        return User::create([
            'name' => 'Level Shopper',
            'email' => $email,
            'password' => bcrypt('password'),
            'role' => UserRole::USER,
            'loyalty_points' => 0,
            'is_active' => true,
        ]);
    }

    private function createOrderFor(User $user, array $overrides = []): Order
    {
        static $seq = 1;
        $seq++;

        $order = Order::create(array_merge([
            'user_id' => $user->id,
            'order_number' => 'ORDTEST' . str_pad((string) $seq, 5, '0', STR_PAD_LEFT),
            'subtotal' => 1000,
            'discount' => 0,
            'coupon_discount' => 0,
            'offer_discount' => 0,
            'points_used' => 0,
            'delivery_fee' => 50,
            'total_amount' => 1050,
            'refunded_amount' => 0,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PENDING,
            'payment_method' => PaymentMethod::COD,
        ], $overrides));

        if ($order->payment_status === PaymentStatus::PAID && (float) $order->total_amount > 0) {
            \App\Models\Payment::create([
                'order_id' => $order->id,
                'user_id' => $user->id,
                'payment_scope' => \App\Enums\PaymentScope::ORDER,
                'gateway' => $order->payment_method === PaymentMethod::ONLINE ? 'razorpay' : 'offline',
                'method' => $order->payment_method,
                'status' => PaymentStatus::PAID,
                'amount' => $order->total_amount,
                'currency' => 'INR',
                'paid_at' => now(),
            ]);
        }

        return $order;
    }

    public function test_lifetime_shopping_counts_only_eligible_delivered_customer_orders_and_excludes_shipping_and_retailer_orders(): void
    {
        $service = app(LifetimeShoppingService::class);
        $customer = $this->createCustomer();
        $retailer = User::create([
            'name' => 'Test Retailer',
            'email' => 'test-retailer@example.com',
            'password' => bcrypt('password'),
            'role' => UserRole::RETAILER,
            'loyalty_points' => 0,
            'is_active' => true,
        ]);

        // Eligible delivered COD (points redeemed does NOT reduce merchandise total; delivery_fee excluded)
        $this->createOrderFor($customer, [
            'subtotal' => 2500,
            'coupon_discount' => 200,
            'offer_discount' => 100,
            'points_used' => 500,
            'discount' => 305, // 200 + 100 + ₹5 points
            'delivery_fee' => 80,
            'total_amount' => 2275,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::COD,
        ]);

        // Eligible delivered prepaid
        $this->createOrderFor($customer, [
            'subtotal' => 1000,
            'delivery_fee' => 40,
            'total_amount' => 1040,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);

        // Excluded: pending, cancelled, failed payment, refunded payment
        $this->createOrderFor($customer, ['subtotal' => 900, 'status' => OrderStatus::PENDING]);
        $this->createOrderFor($customer, ['subtotal' => 900, 'status' => OrderStatus::CANCELLED]);
        $this->createOrderFor($customer, ['subtotal' => 900, 'status' => OrderStatus::DELIVERED, 'payment_status' => PaymentStatus::FAILED, 'payment_method' => PaymentMethod::ONLINE]);
        $this->createOrderFor($customer, ['subtotal' => 900, 'status' => OrderStatus::DELIVERED, 'payment_status' => PaymentStatus::REFUNDED, 'payment_method' => PaymentMethod::ONLINE]);

        // Retailer delivered paid order also counts towards retailer's own lifetime shopping
        $this->createOrderFor($retailer, [
            'subtotal' => 5000,
            'total_amount' => 5000,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
        ]);

        // (2500 - 200 - 100) + 1000 = 3200
        $this->assertSame(3200.0, $service->calculateLifetimeSpending($customer));
        $this->assertSame(5000.0, $service->calculateLifetimeSpending($retailer));
    }

    public function test_multiple_level_skips_and_milestone_rewards_on_delivery_and_duplicate_idempotency(): void
    {
        $bronze = LoyaltyLevel::create(['name' => 'Bronze', 'minimum_lifetime_spending' => 0, 'reward_points' => 0, 'sort_order' => 1]);
        $silver = LoyaltyLevel::create(['name' => 'Silver', 'minimum_lifetime_spending' => 2000, 'reward_points' => 100, 'sort_order' => 2]);
        $gold = LoyaltyLevel::create(['name' => 'Gold', 'minimum_lifetime_spending' => 5000, 'reward_points' => 500, 'sort_order' => 3]);

        $m1 = LoyaltyMilestone::create(['name' => '5k Milestone', 'spending_threshold' => 5000, 'reward_points' => 250]);

        $customer = $this->createCustomer();
        $order = $this->createOrderFor($customer, [
            'subtotal' => 5000, // exact threshold boundary
            'total_amount' => 5000,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);

        // Trigger confirmation then delivery via AdminOrderController
        $this->actingAs($this->admin)
            ->post(route('admin.orders.status', $order), ['status' => OrderStatus::CONFIRMED->value])
            ->assertRedirect();
        $this->actingAs($this->admin)
            ->post(route('admin.orders.status', $order), ['status' => OrderStatus::DELIVERED->value])
            ->assertRedirect();

        $customer->refresh();
        $this->assertSame($gold->id, $customer->current_loyalty_level_id);
        $this->assertEquals(5000.00, (float) $customer->lifetime_eligible_spending);
        // Silver (100) + Gold (500) + Milestone (250) = 850 points
        $this->assertSame(850, $customer->loyalty_points);

        // Duplicate sync / delivery call must NOT award duplicate points
        app(LifetimeShoppingService::class)->syncForUser($customer, $order);
        $this->assertSame(850, $customer->fresh()->loyalty_points);
        $this->assertSame(2, LoyaltyTransaction::where('user_id', $customer->id)->where('type', 'LEVEL_UP_REWARD')->count());
        $this->assertSame(1, LoyaltyTransaction::where('user_id', $customer->id)->where('type', 'MILESTONE_REWARD')->count());
        $this->assertDatabaseHas('user_loyalty_level_histories', ['user_id' => $customer->id, 'loyalty_level_id' => $bronze->id]);
        $this->assertDatabaseHas('user_loyalty_level_histories', ['user_id' => $customer->id, 'loyalty_level_id' => $silver->id]);
        $this->assertDatabaseHas('user_loyalty_milestones', ['user_id' => $customer->id, 'loyalty_milestone_id' => $m1->id]);
    }

    public function test_partial_refund_and_cancellation_recalculate_level_and_reverse_rewards_safely(): void
    {
        $silver = LoyaltyLevel::create(['name' => 'Silver', 'minimum_lifetime_spending' => 2000, 'reward_points' => 100, 'sort_order' => 1]);
        $gold = LoyaltyLevel::create(['name' => 'Gold', 'minimum_lifetime_spending' => 5000, 'reward_points' => 500, 'sort_order' => 2]);
        LoyaltyMilestone::create(['name' => '5k Milestone', 'spending_threshold' => 5000, 'reward_points' => 250]);

        $customer = $this->createCustomer();
        $order = $this->createOrderFor($customer, [
            'subtotal' => 5500,
            'total_amount' => 5500,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);

        $this->actingAs($this->admin)
            ->post(route('admin.orders.status', $order), ['status' => OrderStatus::CONFIRMED->value]);
        $this->actingAs($this->admin)
            ->post(route('admin.orders.status', $order), ['status' => OrderStatus::DELIVERED->value]);

        $this->assertSame(850, $customer->fresh()->loyalty_points);

        // Partial refund of ₹1,000 drops net spending from ₹5,500 to ₹4,500 (drops from Gold to Silver)
        $this->actingAs($this->admin)
            ->post(route('admin.orders.payment-status', $order), [
                'payment_status' => PaymentStatus::PAID->value,
                'refunded_amount' => 1000,
            ]);

        $customer->refresh();
        $this->assertEquals(4500.00, (float) $customer->lifetime_eligible_spending);
        $this->assertSame($silver->id, $customer->current_loyalty_level_id);
        // Gold (500) + 5k Milestone (250) reversed => 100 remaining
        $this->assertSame(100, $customer->loyalty_points);
        $this->assertDatabaseHas('loyalty_transactions', ['user_id' => $customer->id, 'type' => 'LEVEL_REWARD_REVERSAL', 'points' => -500]);
        $this->assertDatabaseHas('loyalty_transactions', ['user_id' => $customer->id, 'type' => 'MILESTONE_REWARD_REVERSAL', 'points' => -250]);

        // Even if customer spent remaining points before full cancellation, balance never goes negative
        $customer->update(['loyalty_points' => 20]);
        $this->actingAs($this->admin)
            ->post(route('admin.orders.status', $order), ['status' => OrderStatus::CANCELLED->value]);

        $this->assertSame(0, $customer->fresh()->loyalty_points);
        $this->assertNull($customer->fresh()->current_loyalty_level_id);
    }

    public function test_global_and_individual_reward_toggles_preserve_level_progression_without_points(): void
    {
        Setting::setValue('level_up_rewards_enabled', '0');
        Setting::setValue('milestone_rewards_enabled', '0');

        $silver = LoyaltyLevel::create(['name' => 'Silver', 'minimum_lifetime_spending' => 2000, 'reward_points' => 100, 'reward_enabled' => true]);
        LoyaltyMilestone::create(['name' => '2k Milestone', 'spending_threshold' => 2000, 'reward_points' => 200]);

        $customer = $this->createCustomer();
        $order = $this->createOrderFor($customer, [
            'subtotal' => 2500,
            'total_amount' => 2500,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);

        app(LifetimeShoppingService::class)->syncForUser($customer, $order);

        $customer->refresh();
        $this->assertSame($silver->id, $customer->current_loyalty_level_id);
        $this->assertSame(0, $customer->loyalty_points);
    }

    public function test_admin_crud_authorization_and_customer_loyalty_dashboard_rendering(): void
    {
        $customer = $this->createCustomer();

        // Non-admin blocked
        $this->actingAs($customer)->get('/admin/customer-loyalty')->assertStatus(403);
        $this->actingAs($customer)->post('/admin/customer-loyalty/levels', [
            'name' => 'Hack',
            'minimum_lifetime_spending' => 100,
            'reward_points' => 50,
        ])->assertStatus(403);

        // Admin creates level & milestone
        $this->actingAs($this->admin)->post('/admin/customer-loyalty/levels', [
            'name' => 'Platinum',
            'minimum_lifetime_spending' => 10000,
            'reward_points' => 1000,
            'badge_color' => '#0ea5e9',
            'is_active' => true,
            'reward_enabled' => true,
        ])->assertRedirect();

        $this->actingAs($this->admin)->post('/admin/customer-loyalty/milestones', [
            'name' => 'Mega Milestone',
            'spending_threshold' => 15000,
            'reward_points' => 1500,
            'is_active' => true,
        ])->assertRedirect();

        $this->assertDatabaseHas('loyalty_levels', ['name' => 'Platinum']);
        $this->assertDatabaseHas('loyalty_milestones', ['name' => 'Mega Milestone']);

        $this->actingAs($this->admin)->get('/admin/customer-loyalty')->assertOk();
        $this->actingAs($this->admin)->get("/admin/customer-loyalty/customers/{$customer->id}")->assertOk();
        $this->actingAs($customer)->get('/loyalty')->assertOk();
    }

    public function test_incremental_thresholds_downgrade_and_regain_level_without_reissuing_reversed_reward(): void
    {
        $bronze = LoyaltyLevel::create(['name' => 'Bronze', 'minimum_lifetime_spending' => 0, 'reward_points' => 0, 'reward_enabled' => false, 'sort_order' => 1]);
        $silver = LoyaltyLevel::create(['name' => 'Silver', 'minimum_lifetime_spending' => 2000, 'reward_points' => 100, 'reward_enabled' => true, 'sort_order' => 2]);
        $gold = LoyaltyLevel::create(['name' => 'Gold', 'minimum_lifetime_spending' => 5000, 'reward_points' => 500, 'reward_enabled' => true, 'sort_order' => 3]);

        $customer = $this->createCustomer('gradual@example.com');
        $service = app(LifetimeShoppingService::class);

        // 1. Spends ₹1,999 -> remains Bronze (0 pts)
        $o1 = $this->createOrderFor($customer, [
            'subtotal' => 1999,
            'total_amount' => 1999,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);
        $service->syncForUser($customer, $o1);
        $this->assertSame($bronze->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(0, $customer->fresh()->loyalty_points);

        // 2. Spends ₹1 more (₹2,000) -> upgrades to Silver (+100 pts)
        $o2 = $this->createOrderFor($customer, [
            'subtotal' => 1,
            'total_amount' => 1,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);
        $service->syncForUser($customer, $o2);
        $this->assertSame($silver->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(100, $customer->fresh()->loyalty_points);

        // 3. Spends ₹3,000 more (₹5,000) -> upgrades to Gold (+500 pts = 600 total)
        $o3 = $this->createOrderFor($customer, [
            'subtotal' => 3000,
            'total_amount' => 3000,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);
        $service->syncForUser($customer, $o3);
        $this->assertSame($gold->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(600, $customer->fresh()->loyalty_points);

        // 4. Partial refund of ₹500 drops spending to ₹4,500 -> downgrades to Silver, reverses 500 pts
        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $o3), [
            'payment_status' => PaymentStatus::PAID->value,
            'refunded_amount' => 500,
        ]);
        $this->assertSame($silver->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(100, $customer->fresh()->loyalty_points);

        // 5. New order of ₹1,000 brings spending to ₹5,500 -> regains Gold, MUST NOT re-award Gold 500 pts
        $o4 = $this->createOrderFor($customer, [
            'subtotal' => 1000,
            'total_amount' => 1000,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);
        $service->syncForUser($customer, $o4);
        $this->assertSame($gold->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(100, $customer->fresh()->loyalty_points);
        $this->assertSame(1, LoyaltyTransaction::where('user_id', $customer->id)->where('loyalty_level_id', $gold->id)->where('type', 'LEVEL_UP_REWARD')->count());
    }

    public function test_admin_level_validation_reconciliation_and_non_customer_progress_guard(): void
    {
        $bronze = LoyaltyLevel::create(['name' => 'Bronze', 'minimum_lifetime_spending' => 0, 'reward_points' => 0, 'reward_enabled' => false, 'sort_order' => 1]);
        $silver = LoyaltyLevel::create(['name' => 'Silver', 'minimum_lifetime_spending' => 2000, 'reward_points' => 100, 'reward_enabled' => true, 'sort_order' => 2]);

        $customer = $this->createCustomer('reconcile@example.com');
        $order = $this->createOrderFor($customer, [
            'subtotal' => 2500,
            'total_amount' => 2500,
            'status' => OrderStatus::DELIVERED,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);
        app(LifetimeShoppingService::class)->syncForUser($customer, $order);
        $this->assertSame($silver->id, $customer->fresh()->current_loyalty_level_id);

        // Admin raises Silver threshold to ₹3,000 -> customer must immediately reconcile to Bronze
        $this->actingAs($this->admin)->put("/admin/customer-loyalty/levels/{$silver->id}", [
            'name' => 'Silver',
            'minimum_lifetime_spending' => 3000,
            'reward_points' => 100,
            'reward_enabled' => true,
            'badge_color' => '#64748b',
            'sort_order' => 2,
            'is_active' => true,
        ])->assertRedirect();
        $this->assertSame($bronze->id, $customer->fresh()->current_loyalty_level_id);

        // Duplicate name, negative threshold, negative points rejected
        $this->actingAs($this->admin)->post('/admin/customer-loyalty/levels', [
            'name' => 'Silver',
            'minimum_lifetime_spending' => -10,
            'reward_points' => -5,
        ])->assertSessionHasErrors(['name', 'minimum_lifetime_spending', 'reward_points']);

        // Retailer can also view shoppingProgress on /loyalty and admin can view retailer progress; admin user returns 404
        $retailer = User::create([
            'name' => 'Retailer Progress',
            'email' => 'retailer-progress@example.com',
            'password' => bcrypt('password'),
            'role' => UserRole::RETAILER,
            'loyalty_points' => 0,
            'is_active' => true,
        ]);
        $this->actingAs($retailer)
            ->get('/loyalty')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('shoppingProgress.current_level.id', $bronze->id)
            );
        $this->actingAs($this->admin)->get("/admin/customer-loyalty/customers/{$retailer->id}")->assertOk();
        $this->actingAs($this->admin)->get("/admin/customer-loyalty/customers/{$this->admin->id}")->assertStatus(404);
    }

    public function test_zero_order_individual_reward_off_duplicate_refund_full_refund_toggle_disable_and_highest_level_dashboard(): void
    {
        $bronze = LoyaltyLevel::create(['name' => 'Bronze', 'minimum_lifetime_spending' => 0, 'reward_points' => 0, 'reward_enabled' => false, 'sort_order' => 1]);
        $silver = LoyaltyLevel::create(['name' => 'Silver', 'minimum_lifetime_spending' => 2000, 'reward_points' => 100, 'reward_enabled' => false, 'sort_order' => 2]);
        $gold = LoyaltyLevel::create(['name' => 'Gold', 'minimum_lifetime_spending' => 5000, 'reward_points' => 500, 'reward_enabled' => true, 'sort_order' => 3]);

        $customer = $this->createCustomer('edge@example.com');

        // 1. Customer with no orders -> Bronze, ₹0, next Silver (₹2,000 to go, 0%)
        $this->actingAs($customer)
            ->get('/loyalty')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Customer/Loyalty')
                ->where('shoppingProgress.lifetime_spending', 0)
                ->where('shoppingProgress.current_level.id', $bronze->id)
                ->where('shoppingProgress.next_level.id', $silver->id)
                ->where('shoppingProgress.amount_to_next_level', 2000)
                ->where('shoppingProgress.progress_percent', 0)
                ->where('shoppingProgress.level_up_points_earned', 0)
            );

        // 2. Two orders delivered back-to-back: ₹2,500 (Silver has individual reward_enabled=false) + ₹3,000 (Gold has reward_enabled=true)
        $o1 = $this->createOrderFor($customer, [
            'subtotal' => 2500,
            'total_amount' => 2500,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);
        $o2 = $this->createOrderFor($customer, [
            'subtotal' => 3000,
            'total_amount' => 3000,
            'status' => OrderStatus::PENDING,
            'payment_status' => PaymentStatus::PAID,
            'payment_method' => PaymentMethod::ONLINE,
        ]);

        $this->actingAs($this->admin)->post(route('admin.orders.status', $o1), ['status' => OrderStatus::CONFIRMED->value]);
        $this->actingAs($this->admin)->post(route('admin.orders.status', $o1), ['status' => OrderStatus::DELIVERED->value]);
        $this->assertSame($silver->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(0, $customer->fresh()->loyalty_points); // individual reward_enabled=false

        $this->actingAs($this->admin)->post(route('admin.orders.status', $o2), ['status' => OrderStatus::CONFIRMED->value]);
        $this->actingAs($this->admin)->post(route('admin.orders.status', $o2), ['status' => OrderStatus::DELIVERED->value]);
        $this->assertSame($gold->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(500, $customer->fresh()->loyalty_points); // Gold reward credited

        // 3. Highest level dashboard state (next_level is null)
        $this->actingAs($customer)
            ->get('/loyalty')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('shoppingProgress.current_level.id', $gold->id)
                ->where('shoppingProgress.next_level', null)
                ->where('shoppingProgress.level_up_points_earned', 500)
            );

        // 4. Duplicate refund event on o2 must not reverse twice
        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $o2), [
            'payment_status' => PaymentStatus::PAID->value,
            'refunded_amount' => 1000,
        ]);
        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $o2), [
            'payment_status' => PaymentStatus::PAID->value,
            'refunded_amount' => 1000,
        ]);
        $this->assertSame($silver->id, $customer->fresh()->current_loyalty_level_id);
        $this->assertSame(0, $customer->fresh()->loyalty_points);
        $this->assertSame(1, LoyaltyTransaction::where('user_id', $customer->id)->where('type', 'LEVEL_REWARD_REVERSAL')->count());

        // 5. Admin disables Silver -> customer reconciles down to Bronze
        $this->actingAs($this->admin)->post("/admin/customer-loyalty/levels/{$silver->id}/toggle")->assertRedirect();
        $this->assertSame($bronze->id, $customer->fresh()->current_loyalty_level_id);

        // 6. Full refund via PaymentStatus::REFUNDED on o1 leaves only o2 (₹2,000), then refunding o2 drops to ₹0
        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $o1), [
            'payment_status' => PaymentStatus::REFUNDED->value,
        ]);
        $this->assertEquals(2000.0, (float) $customer->fresh()->lifetime_eligible_spending);

        $this->actingAs($this->admin)->post(route('admin.orders.payment-status', $o2), [
            'payment_status' => PaymentStatus::REFUNDED->value,
        ]);
        $this->assertEquals(0.0, (float) $customer->fresh()->lifetime_eligible_spending);
    }
}

