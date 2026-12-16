<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AccountTransactionType;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\UserRole;
use App\Http\Controllers\AccountLedgerController;
use App\Http\Controllers\Controller;
use App\Models\AccountTransaction;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use App\Notifications\AccountLedgerNotification;
use App\Services\AccountLedgerService;
use App\Services\PaymentService;
use App\Services\RefundService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminFinanceController extends Controller
{
    public function __construct(
        private AccountLedgerService $ledger,
        private PaymentService $paymentService,
        private RefundService $refundService,
    ) {
    }

    public function overview(): Response
    {
        $allLedgers = AccountTransaction::query()
            ->selectRaw('user_id, SUM(credit) as total_credit, SUM(debit) as total_debit')
            ->groupBy('user_id')
            ->get();

        $totalOutstandingPaise = 0;
        $totalAdvancePaise = 0;
        foreach ($allLedgers as $row) {
            $net = AccountLedgerService::toPaise($row->total_credit) - AccountLedgerService::toPaise($row->total_debit);
            if ($net < 0) {
                $totalOutstandingPaise += abs($net);
            } elseif ($net > 0) {
                $totalAdvancePaise += $net;
            }
        }

        $salesTx = AccountTransaction::with('user:id,role')
            ->whereIn('type', [
                AccountTransactionType::PURCHASE->value,
                AccountTransactionType::ORDER_DEBIT_ADJUSTMENT->value,
                AccountTransactionType::ORDER_CANCELLATION->value,
                AccountTransactionType::ORDER_CREDIT_ADJUSTMENT->value,
                AccountTransactionType::SALES_RETURN->value,
            ])
            ->get(['user_id', 'type', 'debit', 'credit']);

        $confirmedSalesPaise = 0;
        $customerSalesPaise = 0;
        $retailerSalesPaise = 0;
        foreach ($salesTx as $tx) {
            $delta = AccountLedgerService::toPaise($tx->debit) - AccountLedgerService::toPaise($tx->credit);
            $confirmedSalesPaise += $delta;
            if ($tx->user?->role === UserRole::RETAILER) {
                $retailerSalesPaise += $delta;
            } else {
                $customerSalesPaise += $delta;
            }
        }

        $totalCollectionsPaise = AccountLedgerService::toPaise(
            Payment::where('status', PaymentStatus::PAID->value)->sum('amount')
        );
        $todayCollectionsPaise = AccountLedgerService::toPaise(
            Payment::where('status', PaymentStatus::PAID->value)->whereDate('paid_at', today())->sum('amount')
        );
        $completedRefundsPaise = AccountLedgerService::toPaise(
            Refund::where('status', RefundStatus::COMPLETED->value)->sum('amount')
        );
        $paymentReversalsPaise = AccountLedgerService::toPaise(
            AccountTransaction::where('type', AccountTransactionType::PAYMENT_REVERSAL->value)->sum('debit')
        );
        $pendingOrderValuePaise = AccountLedgerService::toPaise(
            Order::where('status', OrderStatus::PENDING->value)->sum('total_amount')
        );

        $recentTransactions = AccountTransaction::with(['user:id,name,role', 'order:id,order_number', 'payment:id,receipt_number'])
            ->latest('id')
            ->take(10)
            ->get();

        return Inertia::render('Admin/Finance/Overview', [
            'metrics' => [
                'confirmed_sales' => max(0.0, round($confirmedSalesPaise / 100, 2)),
                'payment_collections' => round($totalCollectionsPaise / 100, 2),
                'today_collections' => round($todayCollectionsPaise / 100, 2),
                'net_collections' => round(($totalCollectionsPaise - $completedRefundsPaise - $paymentReversalsPaise) / 100, 2),
                'outstanding_dues' => round($totalOutstandingPaise / 100, 2),
                'advance_balances' => round($totalAdvancePaise / 100, 2),
                'completed_refunds' => round($completedRefundsPaise / 100, 2),
                'customer_sales' => max(0.0, round($customerSalesPaise / 100, 2)),
                'retailer_sales' => max(0.0, round($retailerSalesPaise / 100, 2)),
                'pending_order_value' => round($pendingOrderValuePaise / 100, 2),
            ],
            'recentTransactions' => $recentTransactions,
        ]);
    }

    public function accounts(Request $request, string $defaultFilter = 'all'): Response
    {
        $search = trim((string) $request->query('search', ''));
        $role = $request->query('role', 'ALL');
        $balanceFilter = $request->query('balance', $defaultFilter);

        $users = User::query()
            ->whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->with('retailerProfile:id,user_id,shop_name')
            ->when($role !== 'ALL', fn ($q) => $q->where('role', $role))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhereHas('retailerProfile', fn ($rq) => $rq->where('shop_name', 'like', "%{$search}%"));
                });
            })
            ->orderBy('name')
            ->get();

        $txAggs = AccountTransaction::query()
            ->selectRaw('user_id, MAX(created_at) as last_tx_at')
            ->groupBy('user_id')
            ->pluck('last_tx_at', 'user_id');

        $rows = $users->map(function (User $u) use ($txAggs) {
            $summary = $this->ledger->getSummary($u->id);
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'role' => $u->role?->value ?? (string) $u->role,
                'shop_name' => $u->retailerProfile?->shop_name,
                'total_purchases' => $summary['total_purchases'],
                'total_payments' => $summary['total_payments'],
                'current_balance' => $summary['current_balance'],
                'outstanding_due' => $summary['outstanding_due'],
                'available_advance' => $summary['available_advance'],
                'last_transaction_at' => $txAggs->get($u->id),
            ];
        })->filter(function (array $row) use ($balanceFilter) {
            return match ($balanceFilter) {
                'due' => $row['current_balance'] < 0,
                'advance' => $row['current_balance'] > 0,
                'settled' => $row['current_balance'] == 0.0,
                default => true,
            };
        })->values();

        return Inertia::render('Admin/Finance/Accounts', [
            'accounts' => $rows,
            'filters' => [
                'search' => $search,
                'role' => $role,
                'balance' => $balanceFilter,
            ],
            'pageMode' => $defaultFilter,
        ]);
    }

    public function showAccount(User $user, Request $request): Response
    {
        if (!in_array($user->role, [UserRole::USER, UserRole::RETAILER], true)) {
            abort(404);
        }

        $user->load('retailerProfile');

        return Inertia::render('Admin/Finance/AccountShow', [
            'accountUser' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role?->value ?? (string) $user->role,
                'shop_name' => $user->retailerProfile?->shop_name,
                'gst_number' => $user->retailerProfile?->gst_number,
            ],
            'summary' => $this->ledger->getSummary($user->id),
            'transactions' => AccountTransaction::with(['order:id,order_number', 'payment:id,receipt_number', 'refund:id,refund_number'])
                ->where('user_id', $user->id)
                ->orderByDesc('id')
                ->paginate(20)
                ->withQueryString(),
            'confirmedOrders' => Order::where('user_id', $user->id)
                ->whereNotIn('status', [OrderStatus::PENDING->value, OrderStatus::CANCELLED->value])
                ->latest('id')
                ->take(15)
                ->get(),
            'pendingOrders' => Order::where('user_id', $user->id)
                ->where('status', OrderStatus::PENDING->value)
                ->latest('id')
                ->take(15)
                ->get(),
            'payments' => Payment::with('order:id,order_number')
                ->where('user_id', $user->id)
                ->latest('id')
                ->take(20)
                ->get(),
            'refunds' => Refund::with('order:id,order_number')
                ->where('user_id', $user->id)
                ->latest('id')
                ->take(20)
                ->get(),
        ]);
    }

    public function recordPaymentForm(Request $request): Response
    {
        $users = User::whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->with('retailerProfile:id,user_id,shop_name')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'phone' => $u->phone,
                'role' => $u->role?->value ?? (string) $u->role,
                'shop_name' => $u->retailerProfile?->shop_name,
                'current_balance' => $this->ledger->getBalance($u->id),
            ]);

        return Inertia::render('Admin/Finance/ReceivePayment', [
            'users' => $users,
            'selectedUserId' => $request->query('user_id') ? (int) $request->query('user_id') : null,
            'paymentMethods' => [
                PaymentMethod::CASH->value,
                PaymentMethod::UPI->value,
                PaymentMethod::BANK_TRANSFER->value,
                PaymentMethod::CHEQUE->value,
                PaymentMethod::CARD->value,
            ],
        ]);
    }

    public function storePayment(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'amount' => 'required|numeric|min:1|max:5000000',
            'method' => ['required', Rule::enum(PaymentMethod::class)],
            'transaction_reference' => 'nullable|string|max:120',
            'notes' => 'nullable|string|max:500',
            'order_id' => 'nullable|integer|exists:orders,id',
            'idempotency_key' => 'nullable|string|max:120',
            'confirm_immediately' => 'nullable|boolean',
        ]);

        $targetUser = User::findOrFail($validated['user_id']);
        $method = PaymentMethod::from($validated['method']);
        $confirmImmediately = $request->boolean('confirm_immediately', $method !== PaymentMethod::CHEQUE);

        $payment = $this->paymentService->recordOfflinePayment(
            userId: $targetUser->id,
            amount: (float) $validated['amount'],
            method: $method,
            recordedBy: (int) auth()->id(),
            transactionReference: $validated['transaction_reference'] ?? null,
            notes: $validated['notes'] ?? null,
            orderId: isset($validated['order_id']) ? (int) $validated['order_id'] : null,
            idempotencyKey: $validated['idempotency_key'] ?? ('offline:' . auth()->id() . ':' . Str::uuid()),
            confirmImmediately: $confirmImmediately,
        );

        if ($payment->status === PaymentStatus::PAID) {
            $newBalance = $this->ledger->getBalance($targetUser->id);
            DB::afterCommit(function () use ($targetUser, $payment, $newBalance) {
                $targetUser->notifySafely(new AccountLedgerNotification(
                    event: 'payment_received',
                    title: 'Payment Recorded',
                    message: '₹' . number_format((float) $payment->amount, 2) . " payment recorded ({$payment->receipt_number}).",
                    amount: (float) $payment->amount,
                    balanceAfter: $newBalance,
                    url: "/my-khata/receipts/{$payment->id}",
                ));
            });

            return redirect()->route('admin.finance.accounts.show', $targetUser->id)
                ->with('success', "Payment ₹" . number_format((float) $payment->amount, 2) . " recorded! Receipt: {$payment->receipt_number}");
        }

        return redirect()->route('admin.finance.accounts.show', $targetUser->id)
            ->with('success', 'Pending cheque payment recorded. Confirm it once cleared.');
    }

    public function confirmPayment(Payment $payment): RedirectResponse
    {
        $confirmed = $this->paymentService->confirmPendingPayment($payment, (int) auth()->id());

        if ($confirmed->user) {
            $newBalance = $this->ledger->getBalance($confirmed->user_id);
            DB::afterCommit(function () use ($confirmed, $newBalance) {
                $confirmed->user->notifySafely(new AccountLedgerNotification(
                    event: 'payment_confirmed',
                    title: 'Payment Confirmed',
                    message: '₹' . number_format((float) $confirmed->amount, 2) . " payment cleared ({$confirmed->receipt_number}).",
                    amount: (float) $confirmed->amount,
                    balanceAfter: $newBalance,
                    url: "/my-khata/receipts/{$confirmed->id}",
                ));
            });
        }

        return back()->with('success', "Payment confirmed! Receipt: {$confirmed->receipt_number}");
    }

    public function reversePayment(Request $request, Payment $payment): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:255',
        ]);

        $this->paymentService->reversePayment($payment, (int) auth()->id(), $validated['reason']);

        return back()->with('success', 'Payment reversed and ledger updated.');
    }

    public function transactions(Request $request): Response
    {
        $type = $request->query('type');
        $search = trim((string) $request->query('search', ''));
        $from = $request->query('from');
        $to = $request->query('to');

        $transactions = AccountTransaction::with(['user:id,name,email,role', 'order:id,order_number', 'payment:id,receipt_number', 'refund:id,refund_number'])
            ->when($type, fn ($q) => $q->where('type', $type))
            ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('description', 'like', "%{$search}%")
                        ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"));
                });
            })
            ->orderByDesc('id')
            ->paginate(25)
            ->withQueryString();

        return Inertia::render('Admin/Finance/Transactions', [
            'transactions' => $transactions,
            'types' => AccountTransactionType::cases(),
            'filters' => [
                'type' => $type,
                'search' => $search,
                'from' => $from,
                'to' => $to,
            ],
        ]);
    }

    public function receipts(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $receipts = Payment::with(['user:id,name,phone,role', 'order:id,order_number', 'recordedBy:id,name'])
            ->whereNotNull('receipt_number')
            ->when($search !== '', function ($q) use ($search) {
                $q->where('receipt_number', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%"));
            })
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Admin/Finance/Receipts', [
            'receipts' => $receipts,
            'filters' => ['search' => $search],
        ]);
    }

    public function showReceipt(Payment $payment): Response
    {
        return Inertia::render('Account/Receipt', AccountLedgerController::buildReceiptProps($payment));
    }

    public function refunds(Request $request): Response
    {
        $refunds = Refund::with(['user:id,name,role', 'order:id,order_number', 'payment:id,receipt_number', 'processor:id,name'])
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        $usersWithAdvance = User::whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->orderBy('name')
            ->get()
            ->map(function (User $u) {
                $bal = $this->ledger->getBalance($u->id);
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'role' => $u->role?->value ?? (string) $u->role,
                    'available_advance' => $bal > 0 ? $bal : 0.0,
                ];
            })
            ->filter(fn (array $row) => $row['available_advance'] > 0)
            ->values();

        return Inertia::render('Admin/Finance/Refunds', [
            'refunds' => $refunds,
            'usersWithAdvance' => $usersWithAdvance,
        ]);
    }

    public function storeRefund(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'amount' => 'required|numeric|min:1|max:5000000',
            'refund_method' => 'required|string|in:CASH,UPI,BANK_TRANSFER,RAZORPAY,MANUAL',
            'reason' => 'required|string|max:500',
            'order_id' => 'nullable|integer|exists:orders,id',
            'payment_id' => 'nullable|integer|exists:payments,id',
            'idempotency_key' => 'nullable|string|max:120',
            'complete_immediately' => 'nullable|boolean',
        ]);

        try {
            $refund = $this->refundService->createAndProcessRefund(
                userId: (int) $validated['user_id'],
                amount: (float) $validated['amount'],
                refundMethod: $validated['refund_method'],
                reason: $validated['reason'],
                processedBy: (int) auth()->id(),
                orderId: isset($validated['order_id']) ? (int) $validated['order_id'] : null,
                paymentId: isset($validated['payment_id']) ? (int) $validated['payment_id'] : null,
                idempotencyKey: $validated['idempotency_key'] ?? null,
                completeImmediately: $request->boolean('complete_immediately', true),
            );
        } catch (\RuntimeException|\InvalidArgumentException $e) {
            return back()->with('error', $e->getMessage());
        }

        if ($refund->status === RefundStatus::COMPLETED && $refund->user) {
            $newBalance = $this->ledger->getBalance($refund->user_id);
            DB::afterCommit(function () use ($refund, $newBalance) {
                $refund->user->notifySafely(new AccountLedgerNotification(
                    event: 'refund_completed',
                    title: 'Refund Completed',
                    message: '₹' . number_format((float) $refund->amount, 2) . " refunded ({$refund->refund_number}).",
                    amount: (float) $refund->amount,
                    balanceAfter: $newBalance,
                ));
            });
        }

        return back()->with('success', "Refund {$refund->refund_number} processed successfully.");
    }

    public function completeRefund(Refund $refund): RedirectResponse
    {
        try {
            $completed = $this->refundService->completePendingRefund($refund, (int) auth()->id());
        } catch (\RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Refund {$completed->refund_number} marked completed.");
    }

    public function adjustAccount(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'type' => ['required', Rule::in([AccountTransactionType::DEBIT_ADJUSTMENT->value, AccountTransactionType::CREDIT_ADJUSTMENT->value])],
            'amount' => 'required|numeric|min:0.01|max:5000000',
            'description' => 'required|string|max:500',
            'idempotency_key' => 'nullable|string|max:120',
        ]);

        $type = AccountTransactionType::from($validated['type']);
        $key = $validated['idempotency_key'] ?? ('adj:' . $user->id . ':' . auth()->id() . ':' . Str::uuid());

        $tx = $this->ledger->postManualAdjustment(
            userId: $user->id,
            type: $type,
            amount: (float) $validated['amount'],
            description: $validated['description'],
            idempotencyKey: $key,
            actorId: (int) auth()->id(),
        );

        AuditLog::create([
            'user_id' => auth()->id(),
            'action' => 'account_adjusted',
            'entity' => 'AccountTransaction',
            'entity_id' => $tx->id,
            'new_values' => [
                'target_user_id' => $user->id,
                'type' => $type->value,
                'amount' => (float) $validated['amount'],
                'description' => $validated['description'],
            ],
            'ip_address' => $request->ip(),
        ]);

        $newBalance = (float) $tx->balance_after;
        DB::afterCommit(function () use ($user, $tx, $validated, $newBalance) {
            $user->notifySafely(new AccountLedgerNotification(
                event: 'adjustment',
                title: 'Account Adjustment',
                message: '₹' . number_format((float) $validated['amount'], 2) . " ({$tx->type->value}): {$validated['description']}",
                amount: (float) $validated['amount'],
                balanceAfter: $newBalance,
            ));
        });

        return back()->with('success', 'Ledger adjustment posted.');
    }

    public function statement(User $user, Request $request): Response
    {
        return Inertia::render('Account/Statement', AccountLedgerController::buildStatementProps($user, $request));
    }
}
