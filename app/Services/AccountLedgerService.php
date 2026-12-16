<?php

namespace App\Services;

use App\Enums\AccountTransactionType;
use App\Models\AccountTransaction;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class AccountLedgerService
{
    public static function toPaise(string|int|float $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    public static function fromPaise(int $paise): string
    {
        return number_format($paise / 100, 2, '.', '');
    }

    public function getBalanceInPaise(int $userId): int
    {
        $rows = AccountTransaction::where('user_id', $userId)
            ->get(['credit', 'debit']);

        $net = 0;
        foreach ($rows as $row) {
            $net += self::toPaise($row->credit) - self::toPaise($row->debit);
        }

        return $net;
    }

    public function getBalance(int $userId): float
    {
        return round($this->getBalanceInPaise($userId) / 100, 2);
    }

    /**
     * @return array{current_balance: float, outstanding_due: float, available_advance: float, total_purchases: float, total_payments: float, total_refunds: float}
     */
    public function getSummary(int $userId): array
    {
        $rows = AccountTransaction::where('user_id', $userId)
            ->get(['type', 'debit', 'credit']);

        $balancePaise = 0;
        $purchasesPaise = 0;
        $paymentsPaise = 0;
        $refundsPaise = 0;

        foreach ($rows as $row) {
            $debit = self::toPaise($row->debit);
            $credit = self::toPaise($row->credit);
            $balancePaise += ($credit - $debit);

            $type = $row->type instanceof AccountTransactionType ? $row->type : AccountTransactionType::from((string) $row->type);
            match ($type) {
                AccountTransactionType::PURCHASE,
                AccountTransactionType::ORDER_DEBIT_ADJUSTMENT => $purchasesPaise += $debit,
                AccountTransactionType::ORDER_CANCELLATION,
                AccountTransactionType::ORDER_CREDIT_ADJUSTMENT,
                AccountTransactionType::SALES_RETURN => $purchasesPaise -= $credit,
                AccountTransactionType::PAYMENT => $paymentsPaise += $credit,
                AccountTransactionType::PAYMENT_REVERSAL => $paymentsPaise -= $debit,
                AccountTransactionType::PAYMENT_REFUND => $refundsPaise += $debit,
                default => null,
            };
        }

        $balance = round($balancePaise / 100, 2);

        return [
            'current_balance' => $balance,
            'outstanding_due' => $balance < 0 ? round(abs($balance), 2) : 0.0,
            'available_advance' => $balance > 0 ? $balance : 0.0,
            'total_purchases' => max(0.0, round($purchasesPaise / 100, 2)),
            'total_payments' => max(0.0, round($paymentsPaise / 100, 2)),
            'total_refunds' => max(0.0, round($refundsPaise / 100, 2)),
        ];
    }

    public function hasOrderPurchasePosting(int $orderId): bool
    {
        return AccountTransaction::where('order_id', $orderId)
            ->where('type', AccountTransactionType::PURCHASE->value)
            ->exists();
    }

    public function getNetPostedPurchasePaise(int $orderId): int
    {
        $rows = AccountTransaction::where('order_id', $orderId)
            ->whereIn('type', [
                AccountTransactionType::PURCHASE->value,
                AccountTransactionType::ORDER_DEBIT_ADJUSTMENT->value,
                AccountTransactionType::ORDER_CREDIT_ADJUSTMENT->value,
                AccountTransactionType::ORDER_CANCELLATION->value,
                AccountTransactionType::SALES_RETURN->value,
            ])
            ->get(['debit', 'credit']);

        $net = 0;
        foreach ($rows as $row) {
            $net += self::toPaise($row->debit) - self::toPaise($row->credit);
        }

        return max(0, $net);
    }

    public function postOrderPurchase(Order $order, ?int $actorId = null): ?AccountTransaction
    {
        $amountPaise = self::toPaise($order->total_amount);
        if ($amountPaise <= 0) {
            return null;
        }

        return $this->postEntry(
            userId: (int) $order->user_id,
            type: AccountTransactionType::PURCHASE,
            debitPaise: $amountPaise,
            creditPaise: 0,
            idempotencyKey: "order:{$order->id}:purchase",
            description: "Order #{$order->order_number} confirmed",
            orderId: $order->id,
            createdBy: $actorId,
        );
    }

    public function postOrderCancellation(Order $order, ?int $actorId = null): ?AccountTransaction
    {
        if (!$this->hasOrderPurchasePosting($order->id)) {
            return null;
        }

        $netPostedPaise = $this->getNetPostedPurchasePaise($order->id);
        if ($netPostedPaise <= 0) {
            return null;
        }

        $originalPurchase = AccountTransaction::where('order_id', $order->id)
            ->where('type', AccountTransactionType::PURCHASE->value)
            ->first();

        return $this->postEntry(
            userId: (int) $order->user_id,
            type: AccountTransactionType::ORDER_CANCELLATION,
            debitPaise: 0,
            creditPaise: $netPostedPaise,
            idempotencyKey: "order:{$order->id}:cancellation",
            description: "Cancelled Order #{$order->order_number} reversal",
            orderId: $order->id,
            reversalOfId: $originalPurchase?->id,
            createdBy: $actorId,
        );
    }

    public function postOrderAdjustment(
        Order $order,
        float $previousAmount,
        float $newAmount,
        ?int $actorId = null,
        ?string $suffix = null,
    ): ?AccountTransaction {
        if (!$this->hasOrderPurchasePosting($order->id)) {
            return null;
        }

        $diffPaise = self::toPaise($newAmount) - self::toPaise($previousAmount);
        if ($diffPaise === 0) {
            return null;
        }

        $uniqueSuffix = $suffix ?: (self::toPaise($previousAmount) . '_to_' . self::toPaise($newAmount) . '_' . now()->timestamp);
        if ($diffPaise > 0) {
            return $this->postEntry(
                userId: (int) $order->user_id,
                type: AccountTransactionType::ORDER_DEBIT_ADJUSTMENT,
                debitPaise: $diffPaise,
                creditPaise: 0,
                idempotencyKey: "order:{$order->id}:adjustment:{$uniqueSuffix}",
                description: "Order #{$order->order_number} amount increased",
                orderId: $order->id,
                createdBy: $actorId,
            );
        }

        return $this->postEntry(
            userId: (int) $order->user_id,
            type: AccountTransactionType::ORDER_CREDIT_ADJUSTMENT,
            debitPaise: 0,
            creditPaise: abs($diffPaise),
            idempotencyKey: "order:{$order->id}:adjustment:{$uniqueSuffix}",
            description: "Order #{$order->order_number} amount reduced",
            orderId: $order->id,
            createdBy: $actorId,
        );
    }

    public function postPaymentCredit(Payment $payment, ?int $actorId = null): ?AccountTransaction
    {
        $amountPaise = self::toPaise($payment->amount);
        if ($amountPaise <= 0) {
            return null;
        }

        $label = $payment->receipt_number ? "Payment received ({$payment->receipt_number})" : 'Payment received';
        if ($payment->order) {
            $label .= " for Order #{$payment->order->order_number}";
        }

        return $this->postEntry(
            userId: (int) $payment->user_id,
            type: AccountTransactionType::PAYMENT,
            debitPaise: 0,
            creditPaise: $amountPaise,
            idempotencyKey: "payment:{$payment->id}:received",
            description: $label,
            orderId: $payment->order_id,
            paymentId: $payment->id,
            createdBy: $actorId ?? $payment->recorded_by,
        );
    }

    public function postPaymentReversal(Payment $payment, ?int $actorId = null, ?string $reason = null): ?AccountTransaction
    {
        $amountPaise = self::toPaise($payment->amount);
        if ($amountPaise <= 0) {
            return null;
        }

        $originalCredit = AccountTransaction::where('payment_id', $payment->id)
            ->where('type', AccountTransactionType::PAYMENT->value)
            ->first();

        if (!$originalCredit) {
            return null;
        }

        return $this->postEntry(
            userId: (int) $payment->user_id,
            type: AccountTransactionType::PAYMENT_REVERSAL,
            debitPaise: $amountPaise,
            creditPaise: 0,
            idempotencyKey: "payment:{$payment->id}:reversal",
            description: $reason ? "Payment reversal: {$reason}" : "Reversal of payment #{$payment->id}",
            orderId: $payment->order_id,
            paymentId: $payment->id,
            reversalOfId: $originalCredit->id,
            createdBy: $actorId,
        );
    }

    public function postRefundDebit(Refund $refund, ?int $actorId = null): ?AccountTransaction
    {
        $amountPaise = self::toPaise($refund->amount);
        if ($amountPaise <= 0) {
            return null;
        }

        return $this->postEntry(
            userId: (int) $refund->user_id,
            type: AccountTransactionType::PAYMENT_REFUND,
            debitPaise: $amountPaise,
            creditPaise: 0,
            idempotencyKey: "refund:{$refund->id}:completed",
            description: "Refund {$refund->refund_number}: {$refund->reason}",
            orderId: $refund->order_id,
            paymentId: $refund->payment_id,
            refundId: $refund->id,
            createdBy: $actorId ?? $refund->processed_by,
        );
    }

    public function postManualAdjustment(
        int $userId,
        AccountTransactionType $type,
        float $amount,
        string $description,
        string $idempotencyKey,
        ?int $actorId = null,
    ): AccountTransaction {
        $amountPaise = self::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Adjustment amount must be greater than zero.');
        }

        if ($type === AccountTransactionType::DEBIT_ADJUSTMENT) {
            return $this->postEntry(
                userId: $userId,
                type: $type,
                debitPaise: $amountPaise,
                creditPaise: 0,
                idempotencyKey: $idempotencyKey,
                description: $description,
                createdBy: $actorId,
            );
        }

        if ($type === AccountTransactionType::CREDIT_ADJUSTMENT) {
            return $this->postEntry(
                userId: $userId,
                type: $type,
                debitPaise: 0,
                creditPaise: $amountPaise,
                idempotencyKey: $idempotencyKey,
                description: $description,
                createdBy: $actorId,
            );
        }

        throw new \InvalidArgumentException('Invalid manual adjustment type.');
    }

    private function postEntry(
        int $userId,
        AccountTransactionType $type,
        int $debitPaise,
        int $creditPaise,
        string $idempotencyKey,
        ?string $description = null,
        ?int $orderId = null,
        ?int $paymentId = null,
        ?int $refundId = null,
        ?int $reversalOfId = null,
        ?int $createdBy = null,
    ): AccountTransaction {
        if ($debitPaise < 0 || $creditPaise < 0) {
            throw new \InvalidArgumentException('Debit and credit amounts must never be negative.');
        }

        if (($debitPaise > 0 && $creditPaise > 0) || ($debitPaise === 0 && $creditPaise === 0)) {
            throw new \InvalidArgumentException('Exactly one of debit or credit must be positive.');
        }

        return DB::transaction(function () use (
            $userId,
            $type,
            $debitPaise,
            $creditPaise,
            $idempotencyKey,
            $description,
            $orderId,
            $paymentId,
            $refundId,
            $reversalOfId,
            $createdBy
        ) {
            User::where('id', $userId)->lockForUpdate()->firstOrFail();

            $existing = AccountTransaction::where('idempotency_key', $idempotencyKey)->first();
            if ($existing) {
                return $existing;
            }

            $currentBalancePaise = $this->getBalanceInPaise($userId);
            $balanceAfterPaise = $currentBalancePaise - $debitPaise + $creditPaise;

            return AccountTransaction::create([
                'user_id' => $userId,
                'type' => $type,
                'debit' => self::fromPaise($debitPaise),
                'credit' => self::fromPaise($creditPaise),
                'balance_after' => self::fromPaise($balanceAfterPaise),
                'order_id' => $orderId,
                'payment_id' => $paymentId,
                'refund_id' => $refundId,
                'reversal_of_id' => $reversalOfId,
                'description' => $description,
                'idempotency_key' => $idempotencyKey,
                'created_by' => $createdBy,
                'created_at' => now(),
            ]);
        });
    }
}
