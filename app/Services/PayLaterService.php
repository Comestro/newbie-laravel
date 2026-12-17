<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PayLaterTransactionType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PayLaterService
{
    public function __construct(
        private LifetimeShoppingService $lifetimeShopping,
    ) {}

    public static function toPaise(float|int|string $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    public static function toRupees(int $paise): float
    {
        return round($paise / 100, 2);
    }

    public function getBalanceInPaise(int $userId): int
    {
        $row = PayLaterTransaction::query()
            ->where('user_id', $userId)
            ->selectRaw("
                COALESCE(SUM(CASE WHEN type IN ('PAYMENT','CANCELLATION','RETURN','CREDIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as total_credits,
                COALESCE(SUM(CASE WHEN type IN ('PURCHASE','REFUND','PAYMENT_REVERSAL','DEBIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as total_debits
            ")
            ->first();

        return self::toPaise($row?->total_credits ?? 0) - self::toPaise($row?->total_debits ?? 0);
    }

    public function getBalance(int $userId): float
    {
        return self::toRupees($this->getBalanceInPaise($userId));
    }

    public static function calculateAvailableCreditPaise(bool $enabled, int $creditLimitPaise, int $balancePaise): int
    {
        return $enabled ? max(0, max(0, $creditLimitPaise) + $balancePaise) : 0;
    }

    public function getAvailableCreditInPaise(User $user, ?int $balancePaise = null): int
    {
        $creditLimitPaise = max(0, self::toPaise($user->credit_limit ?? 0));
        $bal = $balancePaise ?? $this->getBalanceInPaise($user->id);

        return self::calculateAvailableCreditPaise((bool) $user->pay_later_enabled, $creditLimitPaise, $bal);
    }

    public function getSummary(User $user): array
    {
        $balancePaise = $this->getBalanceInPaise($user->id);
        $creditLimitPaise = max(0, self::toPaise($user->credit_limit ?? 0));
        $outstandingDuePaise = max(0, -$balancePaise);
        $enabled = (bool) $user->pay_later_enabled;

        $availableCreditPaise = self::calculateAvailableCreditPaise($enabled, $creditLimitPaise, $balancePaise);

        $agg = PayLaterTransaction::query()
            ->where('user_id', $user->id)
            ->selectRaw("
                COUNT(*) as tx_count,
                COALESCE(SUM(CASE WHEN type IN ('PURCHASE','DEBIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as gross_purchases,
                COALESCE(SUM(CASE WHEN type IN ('CANCELLATION','RETURN','CREDIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as purchase_reversals,
                COALESCE(SUM(CASE WHEN type = 'PAYMENT' THEN amount ELSE 0 END), 0) as gross_payments,
                COALESCE(SUM(CASE WHEN type = 'PAYMENT_REVERSAL' THEN amount ELSE 0 END), 0) as payment_reversals,
                COALESCE(SUM(CASE WHEN type = 'REFUND' THEN amount ELSE 0 END), 0) as total_refunds
            ")
            ->first();

        $netPurchasesPaise = max(0, self::toPaise($agg?->gross_purchases ?? 0) - self::toPaise($agg?->purchase_reversals ?? 0));
        $netPaymentsPaise = max(0, self::toPaise($agg?->gross_payments ?? 0) - self::toPaise($agg?->payment_reversals ?? 0));
        $totalRefundsPaise = self::toPaise($agg?->total_refunds ?? 0);
        $txCount = (int) ($agg?->tx_count ?? 0);

        return [
            'pay_later_enabled' => $enabled,
            'credit_limit' => self::toRupees($creditLimitPaise),
            'current_balance' => self::toRupees($balancePaise),
            'outstanding_due' => self::toRupees($outstandingDuePaise),
            'available_credit' => self::toRupees($availableCreditPaise),
            'total_purchases' => self::toRupees($netPurchasesPaise),
            'total_payments' => self::toRupees($netPaymentsPaise),
            'total_refunds' => self::toRupees($totalRefundsPaise),
            'has_activity' => $txCount > 0 || $balancePaise !== 0,
            'can_access_page' => $enabled || $outstandingDuePaise > 0,
        ];
    }

    public function hasOrderPurchasePosting(int $orderId): bool
    {
        return PayLaterTransaction::where('order_id', $orderId)
            ->where('type', PayLaterTransactionType::PURCHASE->value)
            ->exists();
    }

    public function getNetPostedPurchasePaise(int $orderId): int
    {
        $row = PayLaterTransaction::where('order_id', $orderId)
            ->selectRaw("
                COALESCE(SUM(CASE WHEN type IN ('PURCHASE','DEBIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as debits,
                COALESCE(SUM(CASE WHEN type IN ('CANCELLATION','RETURN','CREDIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as credits
            ")
            ->first();

        return max(0, self::toPaise($row?->debits ?? 0) - self::toPaise($row?->credits ?? 0));
    }

    /**
     * Validate credit limit & post immediate Pay Later purchase debit when order is placed.
     */
    public function placePayLaterOrder(Order $order, ?int $actorId = null): ?PayLaterTransaction
    {
        if ($order->payment_method !== PaymentMethod::PAY_LATER) {
            return null;
        }

        $orderPaise = self::toPaise($order->total_amount);

        return DB::transaction(function () use ($order, $orderPaise, $actorId) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $order->user_id)->lockForUpdate()->firstOrFail();

            if (! $lockedUser->pay_later_enabled) {
                throw new \RuntimeException('Pay Later is not enabled for your account. Please choose Cash on Delivery or Pay Online.');
            }

            if ($orderPaise <= 0) {
                return null;
            }

            $key = "pay_later:order:{$order->id}:purchase";
            if ($existing = PayLaterTransaction::where('idempotency_key', $key)->first()) {
                return $existing;
            }

            $currentBalancePaise = $this->getBalanceInPaise($lockedUser->id);
            $availableCreditPaise = $this->getAvailableCreditInPaise($lockedUser, $currentBalancePaise);

            if ($orderPaise > $availableCreditPaise) {
                $availFormatted = '₹'.number_format(self::toRupees($availableCreditPaise), 2);
                throw new \RuntimeException(
                    "Your available Pay Later limit is {$availFormatted}. Please clear your outstanding dues or choose another payment method."
                );
            }

            $advanceAppliedPaise = min(max(0, $currentBalancePaise), $orderPaise);

            $tx = $this->postTransaction(
                userId: $lockedUser->id,
                type: PayLaterTransactionType::PURCHASE,
                amountPaise: $orderPaise,
                idempotencyKey: $key,
                orderId: $order->id,
                description: "Pay Later order #{$order->order_number}",
                actorId: $actorId ?? $lockedUser->id,
            );

            $settlementStatus = PaymentStatus::PENDING;
            if ($advanceAppliedPaise >= $orderPaise) {
                $settlementStatus = PaymentStatus::PAID;
            } elseif ($advanceAppliedPaise > 0) {
                $settlementStatus = PaymentStatus::PARTIAL;
            }

            $order->update([
                'paid_amount' => self::toRupees($advanceAppliedPaise),
                'payment_status' => $settlementStatus,
            ]);

            return $tx;
        });
    }

    /**
     * Reverse net Pay Later purchase when a Pay Later order is cancelled.
     */
    public function cancelPayLaterOrder(Order $order, ?int $actorId = null): ?PayLaterTransaction
    {
        if ($order->payment_method !== PaymentMethod::PAY_LATER) {
            return null;
        }

        return DB::transaction(function () use ($order, $actorId) {
            User::where('id', $order->user_id)->lockForUpdate()->firstOrFail();

            $key = "pay_later:order:{$order->id}:cancellation";
            if ($existing = PayLaterTransaction::where('idempotency_key', $key)->first()) {
                return $existing;
            }

            $netPostedPaise = $this->getNetPostedPurchasePaise($order->id);
            if ($netPostedPaise <= 0) {
                return null;
            }

            $purchaseTx = PayLaterTransaction::where('order_id', $order->id)
                ->where('type', PayLaterTransactionType::PURCHASE->value)
                ->first();

            $tx = $this->postTransaction(
                userId: $order->user_id,
                type: PayLaterTransactionType::CANCELLATION,
                amountPaise: $netPostedPaise,
                idempotencyKey: $key,
                orderId: $order->id,
                reversalOfId: $purchaseTx?->id,
                description: "Pay Later order #{$order->order_number} cancelled",
                actorId: $actorId,
            );

            $order->update([
                'paid_amount' => 0,
                'payment_status' => PaymentStatus::PENDING,
            ]);

            $lockedUser = User::where('id', $order->user_id)->firstOrFail();
            $this->recalculatePayLaterOrderSettlements($lockedUser, $order->id);

            return $tx;
        });
    }

    /**
     * Post delta adjustment when an existing Pay Later order total is edited.
     */
    public function adjustPayLaterOrder(Order $order, float $previousTotal, float $newTotal, ?int $actorId = null): ?PayLaterTransaction
    {
        if ($order->payment_method !== PaymentMethod::PAY_LATER || $order->status === OrderStatus::CANCELLED) {
            return null;
        }

        $prevPaise = self::toPaise($previousTotal);
        $newPaise = self::toPaise($newTotal);
        $deltaPaise = $newPaise - $prevPaise;

        if ($deltaPaise === 0) {
            return null;
        }

        return DB::transaction(function () use ($order, $deltaPaise, $newPaise, $actorId) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $order->user_id)->lockForUpdate()->firstOrFail();

            if ($deltaPaise > 0) {
                if (! $lockedUser->pay_later_enabled) {
                    throw new \RuntimeException('Cannot increase Pay Later order total while Pay Later is disabled.');
                }
                $availableCreditPaise = $this->getAvailableCreditInPaise($lockedUser);
                if ($deltaPaise > $availableCreditPaise) {
                    throw new \RuntimeException('Order increase exceeds available Pay Later limit.');
                }
            }

            $type = $deltaPaise > 0
                ? PayLaterTransactionType::DEBIT_ADJUSTMENT
                : PayLaterTransactionType::CREDIT_ADJUSTMENT;

            $tx = $this->postTransaction(
                userId: $order->user_id,
                type: $type,
                amountPaise: abs($deltaPaise),
                idempotencyKey: "pay_later:order:{$order->id}:adj:".Str::uuid(),
                orderId: $order->id,
                description: "Pay Later order #{$order->order_number} amount adjusted",
                actorId: $actorId,
            );

            $paidPaise = min($newPaise, self::toPaise($order->paid_amount ?? 0));
            $order->update([
                'paid_amount' => self::toRupees($paidPaise),
                'payment_status' => $newPaise > 0 && $paidPaise >= $newPaise
                    ? PaymentStatus::PAID
                    : ($paidPaise > 0 ? PaymentStatus::PARTIAL : PaymentStatus::PENDING),
            ]);

            return $tx;
        });
    }

    /**
     * Post a confirmed Pay Later repayment and settle unpaid PAY_LATER orders FIFO.
     */
    public function postRepayment(Payment $payment, ?int $actorId = null): ?PayLaterTransaction
    {
        if ($payment->status !== PaymentStatus::PAID) {
            return null;
        }

        $amountPaise = self::toPaise($payment->amount);
        if ($amountPaise <= 0) {
            return null;
        }

        return DB::transaction(function () use ($payment, $amountPaise, $actorId) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $payment->user_id)->lockForUpdate()->firstOrFail();

            $key = "pay_later:payment:{$payment->id}:received";
            if ($existing = PayLaterTransaction::where('idempotency_key', $key)->first()) {
                return $existing;
            }

            $tx = $this->postTransaction(
                userId: $payment->user_id,
                type: PayLaterTransactionType::PAYMENT,
                amountPaise: $amountPaise,
                idempotencyKey: $key,
                paymentId: $payment->id,
                description: 'Pay Later repayment'.($payment->receipt_number ? " ({$payment->receipt_number})" : ''),
                actorId: $actorId ?? $payment->recorded_by,
            );

            $this->allocateRepaymentFifo($lockedUser, $amountPaise);

            return $tx;
        });
    }

    /**
     * Reverse a Pay Later repayment and roll back order settlements if needed.
     */
    public function reverseRepayment(Payment $payment, int $actorId, ?string $reason = null): ?PayLaterTransaction
    {
        return DB::transaction(function () use ($payment, $actorId, $reason) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $payment->user_id)->lockForUpdate()->firstOrFail();

            $key = "pay_later:payment:{$payment->id}:reversal";
            if ($existing = PayLaterTransaction::where('idempotency_key', $key)->first()) {
                return $existing;
            }

            $originalTx = PayLaterTransaction::where('payment_id', $payment->id)
                ->where('type', PayLaterTransactionType::PAYMENT->value)
                ->first();

            if (! $originalTx) {
                return null;
            }

            $amountPaise = self::toPaise($payment->amount);
            $tx = $this->postTransaction(
                userId: $payment->user_id,
                type: PayLaterTransactionType::PAYMENT_REVERSAL,
                amountPaise: $amountPaise,
                idempotencyKey: $key,
                paymentId: $payment->id,
                reversalOfId: $originalTx->id,
                description: trim('Pay Later payment reversed'.($reason ? ": {$reason}" : '')),
                actorId: $actorId,
            );

            $this->recalculatePayLaterOrderSettlements($lockedUser);

            return $tx;
        });
    }

    public function postOrderRefundCredit(Order $order, Refund $refund, ?int $actorId = null): ?PayLaterTransaction
    {
        $amountPaise = self::toPaise($refund->amount);
        if ($amountPaise <= 0) {
            return null;
        }

        return DB::transaction(function () use ($order, $refund, $amountPaise, $actorId) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $order->user_id)->lockForUpdate()->firstOrFail();

            $tx = $this->postTransaction(
                userId: $order->user_id,
                type: PayLaterTransactionType::RETURN,
                amountPaise: $amountPaise,
                idempotencyKey: "pay_later:order:{$order->id}:refund:{$refund->id}",
                orderId: $order->id,
                paymentId: $refund->payment_id,
                description: "Order #{$order->order_number} refund credited to Pay Later ({$refund->refund_number})",
                actorId: $actorId ?? $refund->processed_by,
            );

            $this->recalculatePayLaterOrderSettlements($lockedUser);

            return $tx;
        });
    }

    public function postRefundDebit(Refund $refund, ?int $actorId = null): ?PayLaterTransaction
    {
        $amountPaise = self::toPaise($refund->amount);
        if ($amountPaise <= 0) {
            return null;
        }

        return DB::transaction(function () use ($refund, $amountPaise, $actorId) {
            /** @var User $lockedUser */
            $lockedUser = User::where('id', $refund->user_id)->lockForUpdate()->firstOrFail();

            $key = "pay_later:refund:{$refund->id}:completed";
            if ($existing = PayLaterTransaction::where('idempotency_key', $key)->first()) {
                return $existing;
            }

            $tx = $this->postTransaction(
                userId: $refund->user_id,
                type: PayLaterTransactionType::REFUND,
                amountPaise: $amountPaise,
                idempotencyKey: $key,
                orderId: $refund->order_id,
                paymentId: $refund->payment_id,
                description: "Pay Later refund {$refund->refund_number}: {$refund->reason}",
                actorId: $actorId ?? $refund->processed_by,
            );

            $this->recalculatePayLaterOrderSettlements($lockedUser);

            return $tx;
        });
    }

    public function postManualAdjustment(
        int $userId,
        PayLaterTransactionType $type,
        float $amount,
        string $description,
        string $idempotencyKey,
        ?int $actorId = null,
    ): PayLaterTransaction {
        if (! in_array($type, [PayLaterTransactionType::DEBIT_ADJUSTMENT, PayLaterTransactionType::CREDIT_ADJUSTMENT], true)) {
            throw new \InvalidArgumentException('Manual adjustment must be DEBIT_ADJUSTMENT or CREDIT_ADJUSTMENT.');
        }

        $amountPaise = self::toPaise($amount);
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Adjustment amount must be greater than zero.');
        }

        return $this->postTransaction(
            userId: $userId,
            type: $type,
            amountPaise: $amountPaise,
            idempotencyKey: $idempotencyKey,
            description: $description,
            actorId: $actorId,
        );
    }

    public function updateUserPayLaterSettings(User $targetUser, bool $enabled, float $creditLimit, int $actorId, ?string $ipAddress = null): User
    {
        $oldValues = [
            'pay_later_enabled' => (bool) $targetUser->pay_later_enabled,
            'credit_limit' => (float) $targetUser->credit_limit,
        ];

        $newLimit = max(0, round($creditLimit, 2));

        $targetUser->update([
            'pay_later_enabled' => $enabled,
            'credit_limit' => $newLimit,
        ]);

        AuditLog::create([
            'user_id' => $actorId,
            'action' => 'pay_later_settings_updated',
            'entity' => 'User',
            'entity_id' => $targetUser->id,
            'old_values' => $oldValues,
            'new_values' => [
                'pay_later_enabled' => $enabled,
                'credit_limit' => $newLimit,
            ],
            'ip_address' => $ipAddress,
        ]);

        return $targetUser->fresh();
    }

    /**
     * Distribute a Pay Later repayment across unpaid PAY_LATER orders oldest-first.
     */
    private function allocateRepaymentFifo(User $user, int $amountPaise): void
    {
        $remainingPaise = $amountPaise;

        $unpaidOrders = Order::where('user_id', $user->id)
            ->where('payment_method', PaymentMethod::PAY_LATER->value)
            ->where('status', '!=', OrderStatus::CANCELLED->value)
            ->orderBy('created_at')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $settledDelivered = false;

        foreach ($unpaidOrders as $order) {
            if ($remainingPaise <= 0) {
                break;
            }

            $totalPaise = self::toPaise($order->total_amount);
            $paidPaise = self::toPaise($order->paid_amount ?? 0);
            $duePaise = max(0, $totalPaise - $paidPaise);

            if ($duePaise <= 0) {
                continue;
            }

            $applyPaise = min($remainingPaise, $duePaise);
            $newPaidPaise = $paidPaise + $applyPaise;
            $remainingPaise -= $applyPaise;

            $newStatus = $newPaidPaise >= $totalPaise
                ? PaymentStatus::PAID
                : ($newPaidPaise > 0 ? PaymentStatus::PARTIAL : PaymentStatus::PENDING);

            $order->update([
                'paid_amount' => self::toRupees($newPaidPaise),
                'payment_status' => $newStatus,
            ]);

            if ($newStatus === PaymentStatus::PAID && $order->status === OrderStatus::DELIVERED) {
                $settledDelivered = true;
            }
        }

        if ($settledDelivered) {
            $this->lifetimeShopping->syncForUser($user);
        }
    }

    /**
     * Recompute paid_amount & payment_status across active PAY_LATER orders from total net payments/credits.
     */
    private function recalculatePayLaterOrderSettlements(User $user, ?int $excludeOrderId = null): void
    {
        $poolRow = PayLaterTransaction::where('user_id', $user->id)
            ->selectRaw("
                COALESCE(SUM(CASE WHEN type IN ('PAYMENT','RETURN','CREDIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as credits,
                COALESCE(SUM(CASE WHEN type IN ('PAYMENT_REVERSAL','REFUND') THEN amount ELSE 0 END), 0) as reversals
            ")
            ->first();

        $availablePoolPaise = max(0, self::toPaise($poolRow?->credits ?? 0) - self::toPaise($poolRow?->reversals ?? 0));

        $orders = Order::where('user_id', $user->id)
            ->where('payment_method', PaymentMethod::PAY_LATER->value)
            ->where('status', '!=', OrderStatus::CANCELLED->value)
            ->when($excludeOrderId, fn ($q) => $q->where('id', '!=', $excludeOrderId))
            ->orderBy('created_at')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        foreach ($orders as $order) {
            $totalPaise = self::toPaise($order->total_amount);
            $appliedPaise = min($availablePoolPaise, $totalPaise);
            $availablePoolPaise -= $appliedPaise;

            $status = $totalPaise > 0 && $appliedPaise >= $totalPaise
                ? PaymentStatus::PAID
                : ($appliedPaise > 0 ? PaymentStatus::PARTIAL : PaymentStatus::PENDING);

            $order->update([
                'paid_amount' => self::toRupees($appliedPaise),
                'payment_status' => $status,
            ]);
        }

        $this->lifetimeShopping->syncForUser($user);
    }

    private function postTransaction(
        int $userId,
        PayLaterTransactionType $type,
        int $amountPaise,
        string $idempotencyKey,
        ?int $orderId = null,
        ?int $paymentId = null,
        ?int $reversalOfId = null,
        ?string $description = null,
        ?int $actorId = null,
    ): PayLaterTransaction {
        if ($amountPaise <= 0) {
            throw new \InvalidArgumentException('Pay Later transaction amount must be positive.');
        }

        return DB::transaction(function () use (
            $userId,
            $type,
            $amountPaise,
            $idempotencyKey,
            $orderId,
            $paymentId,
            $reversalOfId,
            $description,
            $actorId
        ) {
            User::where('id', $userId)->lockForUpdate()->firstOrFail();

            if ($existing = PayLaterTransaction::where('idempotency_key', $idempotencyKey)->first()) {
                return $existing;
            }

            $currentPaise = $this->getBalanceInPaise($userId);
            $newBalancePaise = $type->isDebit()
                ? $currentPaise - $amountPaise
                : $currentPaise + $amountPaise;

            return PayLaterTransaction::create([
                'user_id' => $userId,
                'order_id' => $orderId,
                'payment_id' => $paymentId,
                'type' => $type,
                'amount' => self::toRupees($amountPaise),
                'balance_after' => self::toRupees($newBalancePaise),
                'reversal_of_id' => $reversalOfId,
                'description' => $description,
                'idempotency_key' => $idempotencyKey,
                'created_by' => $actorId,
                'created_at' => now(),
            ]);
        });
    }
}
