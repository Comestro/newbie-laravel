<?php

use App\Actions\AdjustCoinsAction;
use App\Actions\CreateOrderAction;
use App\Actions\RecordPaymentAction;
use App\Enums\CoinTransactionType;
use App\Enums\LedgerEntryType;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\CoinSetting;
use App\Models\CoinTransaction;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\RetailerProductMoq;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;

uses(RefreshDatabase::class);

function createVerifiedRetailer(array $profileOverrides = []): RetailerProfile
{
    $user = User::factory()->create([
        'role' => UserRole::RETAILER,
        'phone' => '9876543210',
        'email_verified_at' => now(),
    ]);

    return RetailerProfile::query()->create(array_merge([
        'user_id' => $user->id,
        'shop_name' => 'Bharat Kirana Store',
        'phone' => '9876543210',
        'status' => 'VERIFIED',
        'approved_at' => now(),
        'current_balance' => 0,
        'coin_balance' => 0,
    ], $profileOverrides));
}

function createWholesaleProduct(array $overrides = []): Product
{
    $category = Category::query()->first() ?? Category::query()->create([
        'name' => 'Dairy',
        'slug' => 'dairy',
        'is_active' => true,
    ]);

    return Product::query()->create(array_merge([
        'category_id' => $category->id,
        'name' => 'Full Cream Milk Crate',
        'slug' => 'full-cream-milk-crate-'.uniqid(),
        'sku' => 'SKU-'.strtoupper(uniqid()),
        'unit' => 'crate',
        'price' => 500.00,
        'default_min_qty' => 4,
        'is_active' => true,
    ], $overrides));
}

it('enforces global default_min_qty and retailer-specific MOQ overrides atomically', function () {
    $profile = createVerifiedRetailer();
    $product = createWholesaleProduct(['default_min_qty' => 5, 'price' => 400.00]);
    $action = app(CreateOrderAction::class);

    // Below global MOQ fails
    expect(fn () => $action->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 3],
    ]))->toThrow(ValidationException::class);

    expect(Order::query()->count())->toBe(0);
    expect($profile->fresh()->current_balance)->toBe('0.00');

    // Custom MOQ override allows lower qty and optional custom price
    RetailerProductMoq::query()->create([
        'retailer_profile_id' => $profile->id,
        'product_id' => $product->id,
        'min_qty' => 2,
        'custom_price' => 380.00,
    ]);

    $order = $action->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 2],
    ]);

    expect((float) $order->total_amount)->toBe(760.0);
    expect($order->is_b2b)->toBeTrue();
    expect((float) $profile->fresh()->current_balance)->toBe(760.0);
    expect($profile->fresh()->coin_balance)->toBe(0);
});

it('rolls back entire order transaction if any line fails validation', function () {
    $profile = createVerifiedRetailer();
    $validProduct = createWholesaleProduct(['default_min_qty' => 2, 'price' => 250.00]);
    $restrictedProduct = createWholesaleProduct(['name' => 'Paneer Block', 'default_min_qty' => 10, 'price' => 300.00]);

    $action = app(CreateOrderAction::class);

    expect(fn () => $action->execute($profile, [
        ['product_id' => $validProduct->id, 'quantity' => 3],
        ['product_id' => $restrictedProduct->id, 'quantity' => 5],
    ]))->toThrow(ValidationException::class);

    expect(Order::query()->count())->toBe(0);
    expect(LedgerEntry::query()->count())->toBe(0);
    expect((float) $profile->fresh()->current_balance)->toBe(0.0);
});

it('maintains running Khata ledger across partial payments, dues, and overpayments creating advances', function () {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $profile = createVerifiedRetailer();
    $product = createWholesaleProduct(['default_min_qty' => 2, 'price' => 500.00]);

    CoinSetting::query()->create([
        'coins_per_amount' => 1,
        'amount_step' => 100.00,
        'cash_bonus_multiplier' => 1.50,
        'milestone_amount' => 2000.00,
        'milestone_bonus_coins' => 25,
        'is_active' => true,
    ]);

    $createOrder = app(CreateOrderAction::class);
    $recordPayment = app(RecordPaymentAction::class);

    // 1. Place order of ₹1,500 -> DEBIT ₹1,500, balance = +1500 (Due), 0 coins
    $order = $createOrder->execute($profile, [
        ['product_id' => $product->id, 'quantity' => 3],
    ], actor: $profile->user);

    expect((float) $profile->fresh()->current_balance)->toBe(1500.0)
        ->and($profile->fresh()->dueAmount())->toBe(1500.0)
        ->and($profile->fresh()->balanceStatus())->toBe('DUE')
        ->and($profile->fresh()->coin_balance)->toBe(0);

    // 2. Partial CASH payment of ₹1,000 (not tied to order) -> balance = +500 (Due)
    // Coins: base = 10, cash bonus (1.5x => 15 total) = +5 => total 15 coins
    $payment1 = $recordPayment->execute(
        retailerProfile: $profile,
        amount: 1000.00,
        recordedBy: $admin,
        notes: 'Partial cash collection',
    );

    expect($payment1->order_id)->toBeNull()
        ->and($payment1->method)->toBe(PaymentMethod::CASH)
        ->and((float) $profile->fresh()->current_balance)->toBe(500.0)
        ->and($profile->fresh()->balanceStatus())->toBe('DUE')
        ->and($profile->fresh()->coin_balance)->toBe(15);

    // 3. Overpayment via CASH of ₹2,000 -> balance = -1500 (Advance!)
    // Coins: base = 20, cash bonus = +10, milestone (>= 2000) = +25 => +55 coins -> total 70 coins
    $payment2 = $recordPayment->execute(
        retailerProfile: $profile,
        amount: 2000.00,
        method: PaymentMethod::CASH,
        recordedBy: $admin,
        notes: 'Advance cash settlement',
    );

    $profile->refresh();
    expect((float) $profile->current_balance)->toBe(-1500.0)
        ->and($profile->dueAmount())->toBe(0.0)
        ->and($profile->advanceAmount())->toBe(1500.0)
        ->and($profile->balanceStatus())->toBe('ADVANCE')
        ->and($profile->coin_balance)->toBe(70);

    // Verify running balance snapshots on ledger_entries
    $entries = LedgerEntry::query()
        ->where('retailer_profile_id', $profile->id)
        ->orderBy('id')
        ->get();

    expect($entries)->toHaveCount(3)
        ->and($entries[0]->type)->toBe(LedgerEntryType::Debit)
        ->and((float) $entries[0]->balance_after)->toBe(1500.0)
        ->and($entries[1]->type)->toBe(LedgerEntryType::Credit)
        ->and((float) $entries[1]->balance_after)->toBe(500.0)
        ->and($entries[2]->type)->toBe(LedgerEntryType::Credit)
        ->and((float) $entries[2]->balance_after)->toBe(-1500.0);

    // Verify coin transactions audit trail
    $coinTx = CoinTransaction::query()
        ->where('retailer_profile_id', $profile->id)
        ->orderBy('id')
        ->get();

    expect($coinTx)->toHaveCount(4)
        ->and($coinTx->sum('coins'))->toBe(70)
        ->and($coinTx->last()->balance_after)->toBe(70);

    // Verify no coins earned on UPI beyond base rate (no cash multiplier)
    $upiPayment = $recordPayment->execute(
        retailerProfile: $profile,
        amount: 500.00,
        method: PaymentMethod::UPI,
        recordedBy: $admin,
    );

    expect($upiPayment->method)->toBe(PaymentMethod::UPI)
        ->and($profile->fresh()->coin_balance)->toBe(75);
});

it('supports immediate cash payment during order creation atomically', function () {
    $profile = createVerifiedRetailer();
    $product = createWholesaleProduct(['default_min_qty' => 2, 'price' => 300.00]);

    CoinSetting::query()->create([
        'coins_per_amount' => 2,
        'amount_step' => 100.00,
        'cash_bonus_multiplier' => 1.00,
        'is_active' => true,
    ]);

    $order = app(CreateOrderAction::class)->execute(
        retailerProfile: $profile,
        items: [['product_id' => $product->id, 'quantity' => 4]],
        actor: $profile->user,
        immediatePaymentAmount: 500.00,
        immediatePaymentMethod: PaymentMethod::CASH,
    );

    $profile->refresh();
    expect((float) $order->total_amount)->toBe(1200.0)
        ->and((float) $profile->current_balance)->toBe(700.0)
        ->and($profile->coin_balance)->toBe(10)
        ->and(Payment::query()->where('retailer_profile_id', $profile->id)->count())->toBe(1);
});

it('supports manual bonus coin issuance and atomic redemption checks', function () {
    $admin = User::factory()->create(['role' => UserRole::ADMIN]);
    $profile = createVerifiedRetailer(['coin_balance' => 10]);
    $adjust = app(AdjustCoinsAction::class);

    $bonusTx = $adjust->awardBonus($profile, 40, 'Festival sales target bonus', $admin);
    expect($bonusTx->type)->toBe(CoinTransactionType::Bonus)
        ->and($bonusTx->balance_after)->toBe(50)
        ->and($profile->fresh()->coin_balance)->toBe(50);

    $redeemTx = $adjust->redeem($profile, 20, 'Redeemed for catalog item', $admin);
    expect($redeemTx->type)->toBe(CoinTransactionType::Redeemed)
        ->and($redeemTx->coins)->toBe(-20)
        ->and($redeemTx->balance_after)->toBe(30)
        ->and($profile->fresh()->coin_balance)->toBe(30);

    expect(fn () => $adjust->redeem($profile, 31, 'Over-redemption', $admin))
        ->toThrow(ValidationException::class);

    expect($profile->fresh()->coin_balance)->toBe(30);
});

it('blocks unverified KYC retailers from placing orders when KYC is required', function () {
    $profile = createVerifiedRetailer(['status' => 'PENDING', 'approved_at' => null]);
    $product = createWholesaleProduct(['default_min_qty' => 1, 'price' => 100.00]);

    expect(fn () => app(CreateOrderAction::class)->execute(
        retailerProfile: $profile,
        items: [['product_id' => $product->id, 'quantity' => 2]],
    ))->toThrow(ValidationException::class);
});
