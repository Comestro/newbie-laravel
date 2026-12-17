<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use Illuminate\Support\Facades\DB;

class FinancialReconciliationService
{
    public function __construct(
        private PayLaterService $payLater,
    ) {}

    /**
     * Read-only financial reconciliation report across Pay Later, COD payments, and Loyalty rewards.
     */
    public function reconcile(): array
    {
        $issues = [];

        // 1. Reconcile Pay Later user balances vs active PAY_LATER order net liabilities
        $userIds = PayLaterTransaction::query()
            ->distinct()
            ->pluck('user_id')
            ->merge(
                Order::where('payment_method', PaymentMethod::PAY_LATER->value)
                    ->distinct()
                    ->pluck('user_id')
            )
            ->unique()
            ->values();

        foreach ($userIds as $userId) {
            $ledgerBalancePaise = $this->payLater->getBalanceInPaise((int) $userId);

            $activeOrders = Order::where('user_id', $userId)
                ->where('payment_method', PaymentMethod::PAY_LATER->value)
                ->where('status', '!=', OrderStatus::CANCELLED->value)
                ->get();

            $totalLiabilityPaise = 0;
            $totalSettledPaise = 0;
            foreach ($activeOrders as $o) {
                $totalLiabilityPaise += PayLaterService::toPaise($o->total_amount);
                $totalSettledPaise += PayLaterService::toPaise($o->paid_amount ?? 0);
            }

            $poolRow = PayLaterTransaction::where('user_id', $userId)
                ->selectRaw("
                    COALESCE(SUM(CASE WHEN type IN ('PAYMENT','RETURN') OR (type = 'CREDIT_ADJUSTMENT' AND order_id IS NULL) THEN amount ELSE 0 END), 0) as credits,
                    COALESCE(SUM(CASE WHEN type IN ('PAYMENT_REVERSAL','REFUND') OR (type = 'DEBIT_ADJUSTMENT' AND order_id IS NULL) THEN amount ELSE 0 END), 0) as reversals
                ")
                ->first();

            $settlementPoolPaise = max(0, PayLaterService::toPaise($poolRow?->credits ?? 0) - PayLaterService::toPaise($poolRow?->reversals ?? 0));
            $expectedSettledPaise = min($totalLiabilityPaise, $settlementPoolPaise);

            if ($totalSettledPaise !== $expectedSettledPaise) {
                $issues[] = [
                    'type' => 'PAY_LATER_SETTLEMENT_MISMATCH',
                    'user_id' => (int) $userId,
                    'recorded_settled' => PayLaterService::toRupees($totalSettledPaise),
                    'expected_settled' => PayLaterService::toRupees($expectedSettledPaise),
                    'ledger_balance' => PayLaterService::toRupees($ledgerBalancePaise),
                ];
            }
        }

        // 2. Historical COD orders marked PAID without a corresponding PAID Payment record
        $codOrdersWithoutPayment = Order::where('payment_method', PaymentMethod::COD->value)
            ->where('payment_status', PaymentStatus::PAID->value)
            ->whereDoesntHave('payments', fn ($q) => $q->where('status', PaymentStatus::PAID->value))
            ->get(['id', 'order_number', 'user_id', 'total_amount']);

        foreach ($codOrdersWithoutPayment as $codOrder) {
            $issues[] = [
                'type' => 'COD_PAID_WITHOUT_PAYMENT_RECORD',
                'order_id' => $codOrder->id,
                'order_number' => $codOrder->order_number,
                'user_id' => $codOrder->user_id,
                'amount' => (float) $codOrder->total_amount,
            ];
        }

        // 3. Duplicate ORDER_EARN loyalty transactions for the same order
        $duplicateEarns = LoyaltyTransaction::where('type', 'ORDER_EARN')
            ->whereNotNull('order_id')
            ->select('order_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('order_id')
            ->havingRaw('COUNT(*) > 1')
            ->get();

        foreach ($duplicateEarns as $dup) {
            $issues[] = [
                'type' => 'DUPLICATE_ORDER_LOYALTY_EARN',
                'order_id' => (int) $dup->order_id,
                'count' => (int) $dup->cnt,
            ];
        }

        return [
            'is_balanced' => count($issues) === 0,
            'issue_count' => count($issues),
            'issues' => $issues,
            'cod_missing_payments_count' => $codOrdersWithoutPayment->count(),
            'checked_users' => $userIds->count(),
        ];
    }
}
