<?php

use App\Actions\AdjustCoinsAction;
use App\Actions\RecordPaymentAction;
use App\Enums\LedgerEntryType;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\CoinSetting;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\RetailerProductMoq;
use App\Models\RetailerProfile;
use App\Models\User;
use App\Notifications\NewOrderReceivedNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;

uses(RefreshDatabase::class);

function setupRetailerScenario(): array
{
    $admin = User::factory()->create([
        'role' => UserRole::ADMIN,
        'email_verified_at' => now(),
    ]);

    $retailerUser = User::factory()->create([
        'role' => UserRole::RETAILER,
        'phone' => '9876543210',
        'email_verified_at' => now(),
    ]);

    $profile = RetailerProfile::query()->create([
        'user_id' => $retailerUser->id,
        'shop_name' => 'Kisan Wholesale Mart',
        'phone' => '9876543210',
        'status' => 'VERIFIED',
        'approved_at' => now(),
        'current_balance' => 0,
        'coin_balance' => 0,
    ]);

    $category = Category::query()->create([
        'name' => 'Dairy',
        'slug' => 'dairy',
        'is_active' => true,
    ]);

    $activeProduct = Product::query()->create([
        'category_id' => $category->id,
        'name' => 'Standard Milk Crate',
        'slug' => 'standard-milk-crate',
        'sku' => 'MILK-STD-1L',
        'unit' => 'crate',
        'price' => 500.00,
        'default_min_qty' => 4,
        'is_active' => true,
    ]);

    $inactiveProduct = Product::query()->create([
        'category_id' => $category->id,
        'name' => 'Discontinued Butter',
        'slug' => 'discontinued-butter',
        'sku' => 'BUTTER-OLD',
        'unit' => 'box',
        'price' => 300.00,
        'default_min_qty' => 2,
        'is_active' => false,
    ]);

    CoinSetting::query()->create([
        'coins_per_amount' => 1,
        'amount_step' => 100.00,
        'cash_bonus_multiplier' => 1.50,
        'is_active' => true,
    ]);

    return [$admin, $retailerUser, $profile, $activeProduct, $inactiveProduct];
}

it('renders retailer dashboard as single-screen Quick Order Pad with Khata, MOQ overrides, and Coins', function () {
    [$admin, $retailerUser, $profile, $activeProduct] = setupRetailerScenario();

    RetailerProductMoq::query()->create([
        'retailer_profile_id' => $profile->id,
        'product_id' => $activeProduct->id,
        'min_qty' => 6,
        'custom_price' => 480.00,
    ]);

    app(RecordPaymentAction::class)->execute(
        retailerProfile: $profile,
        amount: 1000.00,
        method: PaymentMethod::CASH,
        recordedBy: $admin,
        notes: 'Opening advance deposit',
    );

    app(AdjustCoinsAction::class)->awardBonus(
        retailerProfile: $profile,
        coins: 20,
        description: 'Welcome bonus',
        actor: $admin,
    );

    $this->actingAs($retailerUser)
        ->get(route('retailer.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Retailer/Dashboard')
            ->where('retailer.balance_status', 'ADVANCE')
            ->where('retailer.advance_amount', 1000)
            ->where('retailer.coin_balance', 35)
            ->has('products', 1)
            ->where('products.0.min_qty', 6)
            ->where('products.0.price', 480)
            ->where('products.0.is_custom_moq', true)
            ->has('ledgerEntries', 1)
            ->has('coinTransactions', 3)
        );
});

it('places wholesale order from dashboard, debits Khata, awards zero coins, and notifies admin', function () {
    Notification::fake();

    [$admin, $retailerUser, $profile, $activeProduct] = setupRetailerScenario();

    $this->actingAs($retailerUser)
        ->post(route('retailer.orders.store'), [
            'items' => [
                ['product_id' => $activeProduct->id, 'quantity' => 5],
            ],
            'notes' => 'Deliver before 7 AM',
        ])
        ->assertRedirect(route('retailer.dashboard'))
        ->assertSessionHas('success');

    $order = Order::query()->latest('id')->firstOrFail();
    expect($order->is_b2b)->toBeTrue()
        ->and((float) $order->total_amount)->toBe(2500.0)
        ->and($order->notes)->toBe('Deliver before 7 AM');

    $profile->refresh();
    expect((float) $profile->current_balance)->toBe(2500.0)
        ->and($profile->coin_balance)->toBe(0);

    $entry = LedgerEntry::query()->where('order_id', $order->id)->firstOrFail();
    expect($entry->type)->toBe(LedgerEntryType::Debit)
        ->and((float) $entry->balance_after)->toBe(2500.0);

    Notification::assertSentTo($admin, NewOrderReceivedNotification::class);
});

it('validates effective min_qty on StoreRetailerOrderRequest for both global and custom MOQs', function () {
    [$admin, $retailerUser, $profile, $activeProduct] = setupRetailerScenario();

    // Below global min_qty (4)
    $this->actingAs($retailerUser)
        ->post(route('retailer.orders.store'), [
            'items' => [
                ['product_id' => $activeProduct->id, 'quantity' => 2],
            ],
        ])
        ->assertSessionHasErrors('items.0.quantity');

    expect(Order::query()->count())->toBe(0);

    // Override min_qty to 8 for this retailer
    RetailerProductMoq::query()->create([
        'retailer_profile_id' => $profile->id,
        'product_id' => $activeProduct->id,
        'min_qty' => 8,
    ]);

    $this->actingAs($retailerUser)
        ->post(route('retailer.orders.store'), [
            'items' => [
                ['product_id' => $activeProduct->id, 'quantity' => 5],
            ],
        ])
        ->assertSessionHasErrors('items.0.quantity');

    expect(Order::query()->count())->toBe(0);
});

it('blocks pending KYC retailer and non-retailer users from dashboard ordering', function () {
    [$admin, $retailerUser, $profile, $activeProduct] = setupRetailerScenario();

    $profile->update(['status' => 'PENDING', 'approved_at' => null]);

    $this->actingAs($retailerUser)
        ->post(route('retailer.orders.store'), [
            'items' => [
                ['product_id' => $activeProduct->id, 'quantity' => 4],
            ],
        ])
        ->assertSessionHasErrors('retailer');

    $customer = User::factory()->create([
        'role' => UserRole::USER,
        'email_verified_at' => now(),
    ]);

    $this->actingAs($customer)
        ->get(route('retailer.dashboard'))
        ->assertForbidden();

    $this->actingAs($customer)
        ->post(route('retailer.orders.store'), [
            'items' => [
                ['product_id' => $activeProduct->id, 'quantity' => 4],
            ],
        ])
        ->assertForbidden();
});
