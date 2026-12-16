<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentAllocationType;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PaymentAllocation;
use App\Models\Refund;
use App\Enums\RefundStatus;
use Illuminate\Support\Facades\DB;

class PaymentAllocationService
{
    public function __construct(
        private AccountLedgerService $ledger,
    ) {
    }

    public function getPaymentAllocatedPaise(int $paymentId): int
    {
        $rows = PaymentAllocation::where('payment_id', $paymentId)->get(['type', 'amount']);
        $net = 0;
        foreach ($rows as $row) {
            $paise = AccountLedgerService::toPaise($row->amount);
            $type = $row->type instanceof PaymentAllocationType ? $row->type : PaymentAllocationType::from((string) $row->type);
            $net += $type === PaymentAllocationType::ALLOCATION ? $paise : -$paise;
        }

        return max(0, $net);
    }

    public function getPaymentRefundedPaise(int $paymentId): int
    {
        $rows = Refund::where('payment_id', $paymentId)
            ->where('status', RefundStatus::COMPLETED->value)
            ->get(['amount']);

        $total = 0;
        foreach ($rows as $row) {
            $total += AccountLedgerService::toPaise($row->amount);
        }

        return $total;
    }

    public function getPaymentAvailablePaise(Payment $payment): int
    {
        if ($payment->status !== PaymentStatus::PAID) {
            return 0;
        }

        $totalPaise = AccountLedgerService::toPaise($payment->amount);
        $allocatedPaise = $this->getPaymentAllocatedPaise($payment->id);
        $refundedPaise = $this->getPaymentRefundedPaise($payment->id);

        return max(0, $totalPaise - $allocatedPaise - $refundedPaise);
    }

    public function getOrderAllocatedPaise(int $orderId): int
    {
        $rows = PaymentAllocation::where('order_id', $orderId)->get(['type', 'amount']);
        $net = 0;
        foreach ($rows as $row) {
            $paise = AccountLedgerService::toPaise($row->amount);
            $type = $row->type instanceof PaymentAllocationType ? $row->type : PaymentAllocationType::from((string) $row->type);
            $net += $type === PaymentAllocationType::ALLOCATION ? $paise : -$paise;
        }

        return max(0, $net);
    }

    public function isOrderEligibleForAllocation(Order $order): bool
    {
        $status = $order->status instanceof OrderStatus ? $order->status : OrderStatus::from((string) $order->status);
        return !in_array($status, [OrderStatus::PENDING, OrderStatus::CANCELLED], true);
    }

    public function syncOrderSettlement(Order $order): Order
    {
        $order->refresh();
        $allocatedPaise = $this->getOrderAllocatedPaise($order->id);
        $totalPaise = AccountLedgerService::toPaise($order->total_amount);
        $refundedPaise = AccountLedgerService::toPaise($order->refunded_amount ?? 0);

        $paidAmount = AccountLedgerService::fromPaise($allocatedPaise);

        if ($order->payment_status === PaymentStatus::REFUNDED || ($refundedPaise > 0 && $refundedPaise >= $totalPaise)) {
            $nextStatus = PaymentStatus::REFUNDED;
        } elseif ($totalPaise <= 0 || $allocatedPaise >= $totalPaise) {
            $nextStatus = $this->isOrderEligibleForAllocation($order) ? PaymentStatus::PAID : PaymentStatus::PENDING;
        } elseif ($allocatedPaise > 0) {
            $nextStatus = PaymentStatus::PARTIAL;
        } else {
            $nextStatus = PaymentStatus::PENDING;
        }

        $order->update([
            'paid_amount' => $paidAmount,
            'payment_status' => $nextStatus,
        ]);

        return $order->fresh();
    }

    public function allocatePayment(Payment $payment, ?int $actorId = null): void
    {
        DB::transaction(function () use ($payment, $actorId) {
            $payment = Payment::where('id', $payment->id)->lockForUpdate()->firstOrFail();
            if ($payment->status !== PaymentStatus::PAID) {
                return;
            }

            $availablePaise = $this->getPaymentAvailablePaise($payment);
            if ($availablePaise <= 0) {
                return;
            }

            $candidateOrders = collect();

            if ($payment->order_id) {
                $targetOrder = Order::where('id', $payment->order_id)
                    ->where('user_id', $payment->user_id)
                    ->lockForUpdate()
                    ->first();
                if ($targetOrder && $this->isOrderEligibleForAllocation($targetOrder)) {
                    $candidateOrders->push($targetOrder);
                }
            }

            $fifoOrders = Order::where('user_id', $payment->user_id)
                ->whereNotIn('status', [OrderStatus::PENDING->value, OrderStatus::CANCELLED->value])
                ->when($payment->order_id, fn ($q) => $q->where('id', '!=', $payment->order_id))
                ->orderByRaw('COALESCE(confirmed_at, created_at) asc')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $candidateOrders = $candidateOrders->merge($fifoOrders);

            foreach ($candidateOrders as $order) {
                if ($availablePaise <= 0) {
                    break;
                }

                $orderTotalPaise = AccountLedgerService::toPaise($order->total_amount);
                $alreadyPaidPaise = $this->getOrderAllocatedPaise($order->id);
                $remainingOrderPaise = max(0, $orderTotalPaise - $alreadyPaidPaise);
                if ($remainingOrderPaise <= 0) {
                    continue;
                }

                $allocPaise = min($availablePaise, $remainingOrderPaise);
                $this->createAllocation($payment, $order, $allocPaise, $actorId);
                $availablePaise -= $allocPaise;
            }
        });
    }

    public function allocateAvailableAdvanceToOrder(Order $order, ?int $actorId = null): void
    {
        DB::transaction(function () use ($order, $actorId) {
            $order = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            if (!$this->isOrderEligibleForAllocation($order)) {
                return;
            }

            $orderTotalPaise = AccountLedgerService::toPaise($order->total_amount);
            $alreadyPaidPaise = $this->getOrderAllocatedPaise($order->id);
            $remainingOrderPaise = max(0, $orderTotalPaise - $alreadyPaidPaise);

            if ($remainingOrderPaise <= 0) {
                $this->syncOrderSettlement($order);
                return;
            }

            // Prioritize confirmed payments directly linked to this order, then oldest available user payments (FIFO)
            $linkedPayments = Payment::where('user_id', $order->user_id)
                ->where('order_id', $order->id)
                ->where('status', PaymentStatus::PAID->value)
                ->orderBy('paid_at')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $otherPayments = Payment::where('user_id', $order->user_id)
                ->where(function ($q) use ($order) {
                    $q->whereNull('order_id')->orWhere('order_id', '!=', $order->id);
                })
                ->where('status', PaymentStatus::PAID->value)
                ->orderBy('paid_at')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            foreach ($linkedPayments->merge($otherPayments) as $payment) {
                if ($remainingOrderPaise <= 0) {
                    break;
                }

                $availablePaise = $this->getPaymentAvailablePaise($payment);
                if ($availablePaise <= 0) {
                    continue;
                }

                $allocPaise = min($availablePaise, $remainingOrderPaise);
                $this->createAllocation($payment, $order, $allocPaise, $actorId);
                $remainingOrderPaise -= $allocPaise;
            }

            $this->syncOrderSettlement($order);
        });
    }

    public function reverseAllocationsForOrder(Order $order, ?int $actorId = null): void
    {
        DB::transaction(function () use ($order, $actorId) {
            $allocations = PaymentAllocation::where('order_id', $order->id)
                ->where('type', PaymentAllocationType::ALLOCATION->value)
                ->lockForUpdate()
                ->get();

            foreach ($allocations as $alloc) {
                $revKey = "alloc_rev:{$alloc->id}";
                if (PaymentAllocation::where('idempotency_key', $revKey)->exists()) {
                    continue;
                }

                PaymentAllocation::create([
                    'payment_id' => $alloc->payment_id,
                    'order_id' => $alloc->order_id,
                    'amount' => $alloc->amount,
                    'type' => PaymentAllocationType::REVERSAL,
                    'reversal_of_id' => $alloc->id,
                    'allocated_by' => $actorId,
                    'idempotency_key' => $revKey,
                    'created_at' => now(),
                ]);
            }

            $this->syncOrderSettlement($order);
        });
    }

    public function reverseExcessOrderAllocations(Order $order, ?int $actorId = null): void
    {
        DB::transaction(function () use ($order, $actorId) {
            $order = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $totalPaise = AccountLedgerService::toPaise($order->total_amount);
            $allocatedPaise = $this->getOrderAllocatedPaise($order->id);
            $excessPaise = $allocatedPaise - $totalPaise;

            if ($excessPaise <= 0) {
                $this->syncOrderSettlement($order);
                return;
            }

            $allocations = PaymentAllocation::where('order_id', $order->id)
                ->where('type', PaymentAllocationType::ALLOCATION->value)
                ->orderByDesc('id')
                ->lockForUpdate()
                ->get();

            foreach ($allocations as $alloc) {
                if ($excessPaise <= 0) {
                    break;
                }

                $alreadyReversedPaise = AccountLedgerService::toPaise(
                    PaymentAllocation::where('reversal_of_id', $alloc->id)->sum('amount')
                );
                $remainingAllocPaise = max(0, AccountLedgerService::toPaise($alloc->amount) - $alreadyReversedPaise);
                if ($remainingAllocPaise <= 0) {
                    continue;
                }

                $revPaise = min($excessPaise, $remainingAllocPaise);
                $revKey = "alloc_rev:{$alloc->id}:" . AccountLedgerService::fromPaise($totalPaise) . ':' . $revPaise;
                if (!PaymentAllocation::where('idempotency_key', $revKey)->exists()) {
                    PaymentAllocation::create([
                        'payment_id' => $alloc->payment_id,
                        'order_id' => $alloc->order_id,
                        'amount' => AccountLedgerService::fromPaise($revPaise),
                        'type' => PaymentAllocationType::REVERSAL,
                        'reversal_of_id' => $alloc->id,
                        'allocated_by' => $actorId,
                        'idempotency_key' => $revKey,
                        'created_at' => now(),
                    ]);
                }

                $excessPaise -= $revPaise;
            }

            $this->syncOrderSettlement($order);
        });
    }

    public function reverseAllocationsForPayment(Payment $payment, ?int $actorId = null): void
    {
        DB::transaction(function () use ($payment, $actorId) {
            $allocations = PaymentAllocation::where('payment_id', $payment->id)
                ->where('type', PaymentAllocationType::ALLOCATION->value)
                ->lockForUpdate()
                ->get();

            $affectedOrderIds = [];
            foreach ($allocations as $alloc) {
                $revKey = "alloc_rev:{$alloc->id}";
                if (PaymentAllocation::where('idempotency_key', $revKey)->exists()) {
                    continue;
                }

                PaymentAllocation::create([
                    'payment_id' => $alloc->payment_id,
                    'order_id' => $alloc->order_id,
                    'amount' => $alloc->amount,
                    'type' => PaymentAllocationType::REVERSAL,
                    'reversal_of_id' => $alloc->id,
                    'allocated_by' => $actorId,
                    'idempotency_key' => $revKey,
                    'created_at' => now(),
                ]);

                $affectedOrderIds[] = $alloc->order_id;
            }

            foreach (array_unique($affectedOrderIds) as $orderId) {
                if ($order = Order::find($orderId)) {
                    $this->syncOrderSettlement($order);
                }
            }
        });
    }

    private function createAllocation(Payment $payment, Order $order, int $allocPaise, ?int $actorId = null): void
    {
        if ($allocPaise <= 0) {
            return;
        }

        $seq = PaymentAllocation::where('payment_id', $payment->id)
            ->where('order_id', $order->id)
            ->count() + 1;

        $key = "alloc:p{$payment->id}:o{$order->id}:{$seq}";

        PaymentAllocation::create([
            'payment_id' => $payment->id,
            'order_id' => $order->id,
            'amount' => AccountLedgerService::fromPaise($allocPaise),
            'type' => PaymentAllocationType::ALLOCATION,
            'allocated_by' => $actorId,
            'idempotency_key' => $key,
            'created_at' => now(),
        ]);

        $this->syncOrderSettlement($order);
    }
}
