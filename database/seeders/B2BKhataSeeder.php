<?php

namespace Database\Seeders;

use App\Actions\AdjustCoinsAction;
use App\Actions\CreateOrderAction;
use App\Actions\RecordPaymentAction;
use App\Enums\PaymentMethod;
use App\Models\CoinSetting;
use App\Models\LedgerEntry;
use App\Models\Product;
use App\Models\RetailerProductMoq;
use App\Models\RetailerProfile;
use App\Models\User;
use Illuminate\Database\Seeder;

class B2BKhataSeeder extends Seeder
{
    public function run(): void
    {
        if (! CoinSetting::query()->exists()) {
            CoinSetting::query()->create([
                'coins_per_amount' => 1,
                'amount_step' => 100.00,
                'cash_bonus_multiplier' => 1.25,
                'milestone_amount' => 5000.00,
                'milestone_bonus_coins' => 50,
                'coin_value_in_inr' => 1.00,
                'is_active' => true,
            ]);
        }

        RetailerProfile::query()
            ->whereNull('phone')
            ->with('user')
            ->get()
            ->each(function (RetailerProfile $profile): void {
                if (! empty($profile->user?->phone)) {
                    $profile->update(['phone' => $profile->user->phone]);
                }
            });

        $admin = User::query()->where('email', 'admin@newbie.com')->first();
        $products = Product::query()->active()->with('variants')->orderBy('id')->get();
        if ($products->isEmpty()) {
            return;
        }

        $demoRetailer = User::query()->where('email', 'retailer@newbie.com')->first()?->retailerProfile;
        $rameshProfile = User::query()->where('email', 'ramesh.kirana@example.com')->first()?->retailerProfile;
        $sureshProfile = User::query()->where('email', 'suresh.dairy@example.com')->first()?->retailerProfile;
        $anilProfile = User::query()->where('email', 'anil.supermart@example.com')->first()?->retailerProfile;

        if ($demoRetailer !== null && $products->count() >= 2) {
            RetailerProductMoq::query()->updateOrCreate(
                [
                    'retailer_profile_id' => $demoRetailer->id,
                    'product_id' => $products[0]->id,
                ],
                ['min_qty' => 3]
            );

            RetailerProductMoq::query()->updateOrCreate(
                [
                    'retailer_profile_id' => $demoRetailer->id,
                    'product_id' => $products[1]->id,
                ],
                ['min_qty' => 5]
            );
        }

        if ($rameshProfile !== null && $products->count() >= 1) {
            RetailerProductMoq::query()->updateOrCreate(
                [
                    'retailer_profile_id' => $rameshProfile->id,
                    'product_id' => $products[0]->id,
                ],
                ['min_qty' => 4]
            );
        }

        if (LedgerEntry::query()->exists()) {
            return;
        }

        $createOrder = app(CreateOrderAction::class);
        $recordPayment = app(RecordPaymentAction::class);
        $adjustCoins = app(AdjustCoinsAction::class);

        $firstProduct = $products[0];
        $secondProduct = $products->count() > 1 ? $products[1] : $products[0];

        if ($rameshProfile !== null) {
            $rameshOrder = $createOrder->execute(
                retailerProfile: $rameshProfile,
                items: [
                    ['product_id' => $firstProduct->id, 'quantity' => max(4, $firstProduct->effectiveMinQtyFor($rameshProfile))],
                ],
                actor: $rameshProfile->user,
                notes: 'Morning wholesale milk dispatch',
            );

            $partialCash = round((float) $rameshOrder->total_amount * 0.6, 2);
            if ($partialCash > 0) {
                $recordPayment->execute(
                    retailerProfile: $rameshProfile,
                    amount: $partialCash,
                    method: PaymentMethod::CASH,
                    recordedBy: $admin,
                    notes: 'Partial cash collected by field agent',
                );
            }
        }

        if ($sureshProfile !== null) {
            $sureshOrder = $createOrder->execute(
                retailerProfile: $sureshProfile,
                items: [
                    ['product_id' => $secondProduct->id, 'quantity' => max(8, $secondProduct->effectiveMinQtyFor($sureshProfile))],
                ],
                actor: $sureshProfile->user,
                notes: 'Weekly bulk dairy order',
            );

            $advanceCash = round((float) $sureshOrder->total_amount + 1500.00, 2);
            $recordPayment->execute(
                retailerProfile: $sureshProfile,
                amount: $advanceCash,
                method: PaymentMethod::CASH,
                recordedBy: $admin,
                notes: 'Full bill + ₹1,500 advance deposit',
            );
        }

        if ($anilProfile !== null) {
            $createOrder->execute(
                retailerProfile: $anilProfile,
                items: [
                    ['product_id' => $firstProduct->id, 'quantity' => max(2, $firstProduct->effectiveMinQtyFor($anilProfile))],
                ],
                actor: $anilProfile->user,
                notes: 'Credit Khata order (payment pending)',
            );
        }

        if ($demoRetailer instanceof RetailerProfile) {
            $demoOrder = $createOrder->execute(
                retailerProfile: $demoRetailer,
                items: [
                    ['product_id' => $firstProduct->id, 'quantity' => max(3, $firstProduct->effectiveMinQtyFor($demoRetailer))],
                    ['product_id' => $secondProduct->id, 'quantity' => max(5, $secondProduct->effectiveMinQtyFor($demoRetailer))],
                ],
                actor: $demoRetailer->user,
                notes: 'Initial B2B wholesale Khata order',
                immediatePaymentAmount: 2000.00,
                immediatePaymentMethod: PaymentMethod::CASH,
                paymentNotes: 'Cash counter payment on order placement',
            );

            $adjustCoins->awardBonus(
                retailerProfile: $demoRetailer,
                coins: 25,
                description: 'Welcome B2B Khata onboarding bonus',
                actor: $admin,
            );

            $demoRetailer->refresh();
            if ($demoRetailer->coin_balance >= 10) {
                $adjustCoins->redeem(
                    retailerProfile: $demoRetailer,
                    coins: 10,
                    description: 'Sample coin redemption on wholesale voucher',
                    actor: $admin,
                    order: $demoOrder,
                );
            }
        }
    }
}
