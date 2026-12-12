<?php

use App\Actions\CreateOrderAction;
use App\Actions\RecordPaymentAction;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\CoinSetting;
use App\Models\CoinTransaction;
use App\Models\LedgerEntry;
use App\Models\Product;
use App\Models\RetailerProductMoq;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function setupAdminAndRetailer(): array
{
    $admin = User::factory()->create([
        'role' => UserRole::ADMIN,
        'email_verified_at' => now(),
    ]);

    $retailerUser = User::factory()->create([
        'role' => UserRole::RETAILER,
        'phone' => '9876501234',
        'email_verified_at' => now(),
    ]);

    $profile = RetailerProfile::query()->create([
        'user_id' => $retailerUser->id,
        'shop_name' => 'Patna Wholesale Depot',
        'phone' => '9876501234',
        'status' => 'VERIFIED',
        'approved_at' => now(),
        'current_balance' => 0,
        'coin_balance' => 0,
    ]);

    $category = Category::query()->create([
        'name' => 'Milk & Curd',
        'slug' => 'milk-and-curd',
        'is_active' => true,
    ]);

    $product = Product::query()->create([
        'category_id' => $category->id,
        'name' => 'Toned Milk 1L Crate',
        'slug' => 'toned-milk-1l-crate',
        'sku' => 'MILK-1L-CRT',
        'unit' => 'crate',
        'price' => 600.00,
        'default_min_qty' => 2,
        'is_active' => true,
    ]);

    CoinSetting::query()->create([
        'coins_per_amount' => 1,
        'amount_step' => 100.00,
        'cash_bonus_multiplier' => 1.50,
        'milestone_amount' => 2000.00,
        'milestone_bonus_coins' => 25,
        'coin_value_in_inr' => 1.00,
        'is_active' => true,
    ]);

    return [$admin, $profile, $product];
}

it('renders admin dashboard with Khata KPIs and global quick pay shared props', function () {
    [$admin, $profile, $product] = setupAdminAndRetailer();

    app(CreateOrderAction::class)->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 3],
    ], actor: $profile->user);

    app(RecordPaymentAction::class)->execute(
        retailerProfile: $profile,
        amount: 500.00,
        method: PaymentMethod::CASH,
        recordedBy: $admin,
    );

    $this->actingAs($admin)
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Admin/Dashboard')
            ->where('kpis.totalMarketDue', 1300)
            ->where('kpis.todaysCashCollected', 500)
            ->where('kpis.pendingOrders', 1)
            ->where('kpis.activeCoins', 7)
            ->has('adminQuickPay.retailers', 1)
            ->has('adminQuickPay.coinSettings')
        );
});

it('records cash-first payment from admin modal and updates Khata balance and coins', function () {
    [$admin, $profile, $product] = setupAdminAndRetailer();

    app(CreateOrderAction::class)->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 2],
    ], actor: $profile->user);

    // Overpay ₹1,200 due with ₹2,000 CASH -> ₹800 Advance + coins (20 base + 10 cash bonus + 25 milestone = 55)
    $this->actingAs($admin)
        ->post(route('admin.payments.store'), [
            'retailer_profile_id' => $profile->id,
            'amount' => 2000,
            'notes' => 'Counter cash',
        ])
        ->assertRedirect()
        ->assertSessionHas('success');

    $profile->refresh();
    expect((float) $profile->current_balance)->toBe(-800.0)
        ->and($profile->coin_balance)->toBe(55)
        ->and(LedgerEntry::query()->where('retailer_profile_id', $profile->id)->count())->toBe(2);
});

it('forbids retailers and unauthorized staff from admin Khata actions', function () {
    [$admin, $profile, $product] = setupAdminAndRetailer();

    $staffNoPerms = User::factory()->create([
        'role' => UserRole::STAFF,
        'staff_permissions' => ['banners'],
        'email_verified_at' => now(),
    ]);

    $this->actingAs($profile->user)
        ->post(route('admin.payments.store'), [
            'retailer_profile_id' => $profile->id,
            'amount' => 100,
        ])
        ->assertForbidden();

    $this->actingAs($staffNoPerms)
        ->post(route('admin.payments.store'), [
            'retailer_profile_id' => $profile->id,
            'amount' => 100,
        ])
        ->assertForbidden();

    $this->actingAs($profile->user)
        ->get(route('admin.retailers.index'))
        ->assertForbidden();
});

it('supports filterable order tabs, one-click status transitions, and B2B cancellation Khata reversal', function () {
    [$admin, $profile, $product] = setupAdminAndRetailer();

    $order = app(CreateOrderAction::class)->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 2],
    ], actor: $profile->user);

    expect((float) $profile->fresh()->current_balance)->toBe(1200.0);

    $this->actingAs($admin)
        ->get(route('admin.orders.index', ['tab' => 'pending']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Admin/Orders/Index')
            ->where('tabCounts.pending', 1)
            ->has('orders.data', 1)
        );

    $this->actingAs($admin)
        ->post(route('admin.orders.status', $order), ['status' => OrderStatus::SHIPPED->value])
        ->assertRedirect();

    $this->actingAs($admin)
        ->get(route('admin.orders.index', ['tab' => 'dispatched']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('tabCounts.dispatched', 1)
            ->has('orders.data', 1)
        );

    // Cancelling B2B order reverses the Khata debit
    $this->actingAs($admin)
        ->post(route('admin.orders.status', $order), ['status' => OrderStatus::CANCELLED->value])
        ->assertRedirect();

    expect((float) $profile->fresh()->current_balance)->toBe(0.0);
});

it('renders retailer Khata passbook and manages custom MOQ overrides', function () {
    [$admin, $profile, $product] = setupAdminAndRetailer();

    app(CreateOrderAction::class)->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 2],
    ], actor: $profile->user);

    $this->actingAs($admin)
        ->get(route('admin.retailers.index', ['filter' => 'due']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Admin/Retailers/Index')
            ->has('retailers', 1)
            ->where('retailers.0.balance_status', 'DUE')
        );

    $this->actingAs($admin)
        ->post(route('admin.retailers.moqs.upsert', $profile), [
            'product_id' => $product->id,
            'min_qty' => 6,
            'custom_price' => 575.00,
        ])
        ->assertRedirect();

    $moq = RetailerProductMoq::query()->firstOrFail();
    expect($moq->min_qty)->toBe(6)
        ->and((float) $moq->custom_price)->toBe(575.0);

    $this->actingAs($admin)
        ->get(route('admin.retailers.show', $profile))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Admin/Retailers/Show')
            ->has('ledgerEntries', 1)
            ->has('moqOverrides', 1)
        );

    $this->actingAs($admin)
        ->delete(route('admin.retailers.moqs.destroy', [$profile, $moq]))
        ->assertRedirect();

    expect(RetailerProductMoq::query()->count())->toBe(0);
});

it('updates product price/min_qty/active inline, configures coin rules, and awards manual bonus coins', function () {
    [$admin, $profile, $product] = setupAdminAndRetailer();

    $this->actingAs($admin)
        ->get(route('admin.products.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Admin/Products/Index')
            ->has('coinSettings')
            ->has('retailerOptions', 1)
        );

    $this->actingAs($admin)
        ->patch(route('admin.products.quick-update', $product), [
            'price' => 625.50,
            'default_min_qty' => 5,
            'is_active' => false,
            'unit' => 'box',
        ])
        ->assertRedirect();

    $product->refresh();
    expect((float) $product->price)->toBe(625.5)
        ->and($product->default_min_qty)->toBe(5)
        ->and($product->is_active)->toBeFalse()
        ->and($product->status)->toBe('inactive')
        ->and($product->unit)->toBe('box');

    $this->actingAs($admin)
        ->post(route('admin.coin-settings.update'), [
            'coins_per_amount' => 2,
            'amount_step' => 100,
            'cash_bonus_multiplier' => 2.0,
            'milestone_amount' => 3000,
            'milestone_bonus_coins' => 100,
            'coin_value_in_inr' => 1.5,
            'is_active' => true,
        ])
        ->assertRedirect();

    $setting = CoinSetting::current();
    expect($setting->coins_per_amount)->toBe(2)
        ->and((float) $setting->cash_bonus_multiplier)->toBe(2.0);

    $this->actingAs($admin)
        ->post(route('admin.coins.bonus'), [
            'retailer_profile_id' => $profile->id,
            'coins' => 75,
            'description' => 'Festival target achieved',
        ])
        ->assertRedirect();

    expect($profile->fresh()->coin_balance)->toBe(75)
        ->and(CoinTransaction::query()->where('retailer_profile_id', $profile->id)->count())->toBe(1);
});
