<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\AuditLog;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class OrderFinancialService
{
    public function __construct(
        private AccountLedgerService $ledger,
        private PaymentAllocationService $allocations,
        private LifetimeShoppingService $lifetimeShopping,
    ) {
    }

    /**
     * Validate allowed fulfillment status transitions.
     * Prevents bypassing confirmation or returning financially posted orders back to PENDING.
     */
    public function validateTransition(Order $order, OrderStatus $previousStatus, OrderStatus $newStatus): void
    {
        if ($previousStatus === $newStatus) {
            return;
        }

        if ($previousStatus === OrderStatus::CANCELLED) {
            throw new \RuntimeException('Cancelled orders cannot be reopened directly.');
        }

        if ($previousStatus === OrderStatus::DELIVERED && $newStatus !== OrderStatus::CANCELLED) {
            throw new \RuntimeException('Delivered orders cannot be moved back to an earlier status.');
        }

        if ($newStatus === OrderStatus::PENDING && $this->ledger->hasOrderPurchasePosting($order->id)) {
            throw new \RuntimeException('Financially posted orders cannot return to PENDING.');
        }

        $bypassStatuses = [OrderStatus::PROCESSING, OrderStatus::SHIPPED, OrderStatus::DELIVERED];
        if ($previousStatus === OrderStatus::PENDING && in_array($newStatus, $bypassStatuses, true)) {
            throw new \RuntimeException('Order must be confirmed before moving to processing, shipped, or delivered.');
        }
    }

    /**
     * Atomically post purchase debit (once), allocate available advance/linked payments, and sync settlement.
     */
    public function confirmAndPostOrder(Order $order, ?int $actorId = null): Order
    {
        return DB::transaction(function () use ($order, $actorId) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if ($lockedOrder->status === OrderStatus::CANCELLED) {
                throw new \RuntimeException('Cancelled orders cannot be confirmed.');
            }

            User::where('id', $lockedOrder->user_id)->lockForUpdate()->firstOrFail();

            $updates = [];
            if ($lockedOrder->status === OrderStatus::PENDING) {
                $updates['status'] = OrderStatus::CONFIRMED;
            }
            if (!$lockedOrder->confirmed_at) {
                $updates['confirmed_at'] = now();
            }
            if ($updates !== []) {
                $lockedOrder->update($updates);
                $lockedOrder->refresh();
            }

            if (!$this->ledger->hasOrderPurchasePosting($lockedOrder->id)) {
                $this->ledger->postOrderPurchase($lockedOrder, $actorId);
            }

            $this->allocations->allocateAvailableAdvanceToOrder($lockedOrder, $actorId);

            return $lockedOrder->fresh();
        });
    }

    /**
     * Handle order total adjustment for an already confirmed order.
     */
    public function adjustConfirmedOrder(Order $order, float $previousTotal, float $newTotal, ?int $actorId = null): Order
    {
        return DB::transaction(function () use ($order, $previousTotal, $newTotal, $actorId) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if ($this->ledger->hasOrderPurchasePosting($lockedOrder->id)) {
                $this->ledger->postOrderAdjustment($lockedOrder, $previousTotal, $newTotal, $actorId);

                if (AccountLedgerService::toPaise($newTotal) < AccountLedgerService::toPaise($previousTotal)) {
                    $this->allocations->reverseExcessOrderAllocations($lockedOrder, $actorId);
                } else {
                    $this->allocations->allocateAvailableAdvanceToOrder($lockedOrder, $actorId);
                }
            }

            return $lockedOrder->fresh();
        });
    }

    /**
     * Cancel an order: restore stock, reverse loyalty, reverse ledger purchase (if posted), and free allocations.
     */
    public function cancelOrder(Order $order, OrderStatus $previousStatus, ?int $actorId = null): Order
    {
        return DB::transaction(function () use ($order, $previousStatus, $actorId) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if ($previousStatus === OrderStatus::CANCELLED) {
                return $lockedOrder;
            }

            foreach ($lockedOrder->items()->with('variant')->get() as $item) {
                $item->variant?->increment('stock', $item->quantity);
            }

            if ($lockedOrder->points_used > 0 && $lockedOrder->user) {
                $lockedOrder->user->increment('loyalty_points', $lockedOrder->points_used);
                LoyaltyTransaction::create([
                    'user_id' => $lockedOrder->user_id,
                    'type' => 'ORDER_REFUND',
                    'points' => $lockedOrder->points_used,
                    'amount' => $lockedOrder->discount,
                    'description' => "Refunded from cancelled Order #{$lockedOrder->order_number}",
                    'order_id' => $lockedOrder->id,
                ]);
            }

            LoyaltyTransaction::where('order_id', $lockedOrder->id)
                ->where('type', 'ORDER_EARN_PENDING')
                ->delete();

            $earnedPoints = (int) LoyaltyTransaction::where('order_id', $lockedOrder->id)
                ->where('type', 'ORDER_EARN')
                ->sum('points');

            if ($earnedPoints > 0 && $lockedOrder->user) {
                $lockedOrder->user->refresh();
                $deductPoints = min($earnedPoints, max(0, (int) $lockedOrder->user->loyalty_points));
                if ($deductPoints > 0) {
                    $lockedOrder->user->decrement('loyalty_points', $deductPoints);
                }
                LoyaltyTransaction::create([
                    'user_id' => $lockedOrder->user_id,
                    'type' => 'ORDER_EARN_REVERSAL',
                    'points' => -$deductPoints,
                    'amount' => $lockedOrder->total_amount,
                    'description' => "Reversed earned points from cancelled Order #{$lockedOrder->order_number}",
                    'order_id' => $lockedOrder->id,
                ]);
            }

            // Reverse ledger purchase debit & free allocations (any received online payment stays as advance!)
            $this->allocations->reverseAllocationsForOrder($lockedOrder, $actorId);
            $this->ledger->postOrderCancellation($lockedOrder, $actorId);

            $lockedOrder->update([
                'status' => OrderStatus::CANCELLED,
                'cancelled_at' => $lockedOrder->cancelled_at ?? now(),
            ]);

            if ($lockedOrder->user) {
                $this->lifetimeShopping->syncForUser($lockedOrder->user, $lockedOrder);
            }

            AuditLog::create([
                'user_id' => $actorId,
                'action' => 'order_cancelled',
                'entity' => 'Order',
                'entity_id' => $lockedOrder->id,
                'old_values' => ['status' => $previousStatus->value],
                'new_values' => ['status' => OrderStatus::CANCELLED->value],
                'ip_address' => request()?->ip(),
            ]);

            return $lockedOrder->fresh();
        });
    }
}
