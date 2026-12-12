<?php

namespace App\Actions;

use App\Enums\CoinTransactionType;
use App\Enums\LedgerEntryType;
use App\Enums\LedgerSourceType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\CoinSetting;
use App\Models\CoinTransaction;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Payment;
use App\Models\RetailerProfile;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RecordPaymentAction
{
    /**
     * Atomically record a payment (cash-first), credit the retailer's Khata ledger,
     * and award coins strictly based on the actual payment received.
     */
    public function execute(
        RetailerProfile $retailerProfile,
        float $amount,
        PaymentMethod $method = PaymentMethod::CASH,
        ?Order $order = null,
        ?User $recordedBy = null,
        ?string $referenceNumber = null,
        ?string $notes = null,
        ?CarbonInterface $receivedAt = null,
    ): Payment {
        $normalizedAmount = round($amount, 2);

        if ($normalizedAmount <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'Payment amount must be greater than zero.',
            ]);
        }

        return DB::transaction(function () use (
            $retailerProfile,
            $normalizedAmount,
            $method,
            $order,
            $recordedBy,
            $referenceNumber,
            $notes,
            $receivedAt
        ): Payment {
            $lockedProfile = RetailerProfile::query()
                ->whereKey($retailerProfile->id)
                ->lockForUpdate()
                ->firstOrFail();

            $coinSetting = CoinSetting::query()
                ->where('is_active', true)
                ->latest('id')
                ->lockForUpdate()
                ->first() ?? CoinSetting::current();

            $timestamp = $receivedAt ?? now();
            $paymentNumber = $this->generatePaymentNumber();

            $payment = Payment::query()->create([
                'payment_number' => $paymentNumber,
                'order_id' => $order?->id,
                'user_id' => $lockedProfile->user_id,
                'retailer_profile_id' => $lockedProfile->id,
                'recorded_by' => $recordedBy?->id,
                'gateway' => strtolower($method->value),
                'method' => $method,
                'status' => PaymentStatus::PAID,
                'amount' => $normalizedAmount,
                'currency' => 'INR',
                'reference_number' => $referenceNumber,
                'notes' => $notes,
                'paid_at' => $timestamp,
                'received_at' => $timestamp,
            ]);

            $newBalance = round((float) $lockedProfile->current_balance - $normalizedAmount, 2);
            $lockedProfile->current_balance = $newBalance;

            LedgerEntry::query()->create([
                'retailer_profile_id' => $lockedProfile->id,
                'user_id' => $lockedProfile->user_id,
                'type' => LedgerEntryType::Credit,
                'entry_type' => LedgerSourceType::Payment,
                'amount' => $normalizedAmount,
                'balance_after' => $newBalance,
                'order_id' => $order?->id,
                'payment_id' => $payment->id,
                'description' => "Payment received via {$method->label()} ({$paymentNumber})",
                'created_by' => $recordedBy?->id ?? $lockedProfile->user_id,
                'recorded_at' => $timestamp,
            ]);

            $coinBreakdown = $coinSetting->calculateForPayment($normalizedAmount, $method);
            $currentCoins = (int) $lockedProfile->coin_balance;
            $formattedAmount = number_format($normalizedAmount, 2, '.', '');

            if ($coinBreakdown['earned'] > 0) {
                $currentCoins += $coinBreakdown['earned'];
                CoinTransaction::query()->create([
                    'retailer_profile_id' => $lockedProfile->id,
                    'user_id' => $lockedProfile->user_id,
                    'payment_id' => $payment->id,
                    'order_id' => $order?->id,
                    'type' => CoinTransactionType::Earned,
                    'coins' => $coinBreakdown['earned'],
                    'balance_after' => $currentCoins,
                    'description' => "Earned from ₹{$formattedAmount} {$method->label()} payment ({$paymentNumber})",
                    'created_by' => $recordedBy?->id,
                ]);
            }

            if ($coinBreakdown['total_bonus'] > 0) {
                $currentCoins += $coinBreakdown['total_bonus'];
                $bonusReasons = [];

                if ($coinBreakdown['cash_bonus'] > 0) {
                    $bonusReasons[] = "Cash incentive (+{$coinBreakdown['cash_bonus']})";
                }

                if ($coinBreakdown['milestone_bonus'] > 0) {
                    $bonusReasons[] = "Payment milestone (+{$coinBreakdown['milestone_bonus']})";
                }

                CoinTransaction::query()->create([
                    'retailer_profile_id' => $lockedProfile->id,
                    'user_id' => $lockedProfile->user_id,
                    'payment_id' => $payment->id,
                    'order_id' => $order?->id,
                    'type' => CoinTransactionType::Bonus,
                    'coins' => $coinBreakdown['total_bonus'],
                    'balance_after' => $currentCoins,
                    'description' => implode(' & ', $bonusReasons)." on {$paymentNumber}",
                    'created_by' => $recordedBy?->id,
                ]);
            }

            $lockedProfile->coin_balance = $currentCoins;
            $lockedProfile->save();

            return $payment->load(['ledgerEntries', 'coinTransactions', 'retailerProfile']);
        });
    }

    private function generatePaymentNumber(): string
    {
        return 'PAY-'.now()->format('Ymd').'-'.strtoupper(Str::random(6));
    }
}
