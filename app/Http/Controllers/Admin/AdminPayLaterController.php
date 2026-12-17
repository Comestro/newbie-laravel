<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\PayLaterTransactionType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Controllers\PayLaterController;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\User;
use App\Notifications\PayLaterNotification;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use App\Services\RefundService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminPayLaterController extends Controller
{
    public function __construct(
        private PayLaterService $payLater,
        private PaymentService $paymentService,
        private RefundService $refundService,
    ) {
    }

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $role = $request->query('role', 'ALL');
        $filter = $request->query('filter', 'all');

        $users = User::query()
            ->whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->with('retailerProfile:id,user_id,shop_name')
            ->when(in_array($role, [UserRole::USER->value, UserRole::RETAILER->value], true), fn ($q) => $q->where('role', $role))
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

        $allBalances = PayLaterTransaction::query()
            ->selectRaw("
                user_id,
                COALESCE(SUM(CASE WHEN type IN ('PAYMENT','CANCELLATION','RETURN','CREDIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as credits,
                COALESCE(SUM(CASE WHEN type IN ('PURCHASE','REFUND','PAYMENT_REVERSAL','DEBIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as debits
            ")
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $totalOutstandingPaise = 0;
        $usersWithDuesCount = 0;

        $rows = $users->map(function (User $u) use ($allBalances, &$totalOutstandingPaise, &$usersWithDuesCount) {
            $balRow = $allBalances->get($u->id);
            $balancePaise = PayLaterService::toPaise($balRow?->credits ?? 0) - PayLaterService::toPaise($balRow?->debits ?? 0);
            $creditLimitPaise = max(0, PayLaterService::toPaise($u->credit_limit ?? 0));
            $outstandingPaise = max(0, -$balancePaise);
            $enabled = (bool) $u->pay_later_enabled;
            $availableCreditPaise = PayLaterService::calculateAvailableCreditPaise($enabled, $creditLimitPaise, $balancePaise);

            if ($outstandingPaise > 0) {
                $totalOutstandingPaise += $outstandingPaise;
                $usersWithDuesCount++;
            }

            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'role' => $u->role?->value ?? (string) $u->role,
                'shop_name' => $u->retailerProfile?->shop_name,
                'pay_later_enabled' => $enabled,
                'credit_limit' => PayLaterService::toRupees($creditLimitPaise),
                'current_balance' => PayLaterService::toRupees($balancePaise),
                'outstanding_due' => PayLaterService::toRupees($outstandingPaise),
                'available_credit' => PayLaterService::toRupees($availableCreditPaise),
            ];
        })->filter(function (array $row) use ($filter) {
            return match ($filter) {
                'enabled' => $row['pay_later_enabled'],
                'due' => $row['outstanding_due'] > 0,
                default => true,
            };
        })->values();

        $totalRepaymentsPaise = PayLaterService::toPaise(
            Payment::where('payment_scope', PaymentScope::PAY_LATER->value)
                ->where('status', PaymentStatus::PAID->value)
                ->sum('amount')
        );

        return Inertia::render('Admin/PayLater/Index', [
            'metrics' => [
                'total_outstanding_dues' => PayLaterService::toRupees($totalOutstandingPaise),
                'total_repayments' => PayLaterService::toRupees($totalRepaymentsPaise),
                'users_with_dues' => $usersWithDuesCount,
            ],
            'accounts' => $rows,
            'filters' => [
                'search' => $search,
                'role' => $role,
                'filter' => $filter,
            ],
        ]);
    }

    public function show(User $user): Response
    {
        if (!in_array($user->role, [UserRole::USER, UserRole::RETAILER], true)) {
            abort(404);
        }

        $user->load('retailerProfile');

        return Inertia::render('Admin/PayLater/Show', [
            'accountUser' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role?->value ?? (string) $user->role,
                'shop_name' => $user->retailerProfile?->shop_name,
            ],
            'summary' => $this->payLater->getSummary($user),
            'orders' => Order::where('user_id', $user->id)
                ->where('payment_method', PaymentMethod::PAY_LATER->value)
                ->latest('id')
                ->take(20)
                ->get(),
            'payments' => Payment::where('user_id', $user->id)
                ->where('payment_scope', PaymentScope::PAY_LATER->value)
                ->latest('id')
                ->take(20)
                ->get(),
            'transactions' => PayLaterTransaction::with(['order:id,order_number', 'payment:id,receipt_number'])
                ->where('user_id', $user->id)
                ->orderByDesc('id')
                ->paginate(20)
                ->withQueryString(),
            'refunds' => Refund::where('user_id', $user->id)->latest('id')->take(15)->get(),
            'paymentMethods' => [
                PaymentMethod::CASH->value,
                PaymentMethod::UPI->value,
                PaymentMethod::BANK_TRANSFER->value,
                PaymentMethod::CHEQUE->value,
                PaymentMethod::CARD->value,
            ],
        ]);
    }

    public function updateSettings(Request $request, User $user): RedirectResponse
    {
        if (!in_array($user->role, [UserRole::USER, UserRole::RETAILER], true)) {
            abort(404);
        }

        $validated = $request->validate([
            'pay_later_enabled' => 'required|boolean',
            'credit_limit' => 'required|numeric|min:0|max:10000000',
        ]);

        $updated = $this->payLater->updateUserPayLaterSettings(
            targetUser: $user,
            enabled: (bool) $validated['pay_later_enabled'],
            creditLimit: (float) $validated['credit_limit'],
            actorId: (int) auth()->id(),
            ipAddress: $request->ip(),
        );

        DB::afterCommit(function () use ($updated) {
            $statusLabel = $updated->pay_later_enabled ? 'enabled' : 'disabled';
            $updated->notifySafely(new PayLaterNotification(
                event: 'settings_updated',
                title: 'Pay Later Settings Updated',
                message: "Pay Later is {$statusLabel} with limit ₹" . number_format((float) $updated->credit_limit, 2) . '.',
            ));
        });

        return back()->with('success', 'Pay Later settings updated.');
    }

    public function receivePaymentForm(Request $request): Response
    {
        $users = User::whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->with('retailerProfile:id,user_id,shop_name')
            ->orderBy('name')
            ->get()
            ->map(function (User $u) {
                $summary = $this->payLater->getSummary($u);
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'phone' => $u->phone,
                    'role' => $u->role?->value ?? (string) $u->role,
                    'shop_name' => $u->retailerProfile?->shop_name,
                    'current_balance' => $summary['current_balance'],
                    'outstanding_due' => $summary['outstanding_due'],
                ];
            });

        return Inertia::render('Admin/PayLater/ReceivePayment', [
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

    public function storeRepayment(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'amount' => 'required|numeric|min:1|max:5000000',
            'method' => ['required', Rule::enum(PaymentMethod::class)],
            'transaction_reference' => 'nullable|string|max:120',
            'notes' => 'nullable|string|max:500',
            'idempotency_key' => 'nullable|string|max:120',
            'confirm_immediately' => 'nullable|boolean',
        ]);

        $targetUser = User::findOrFail($validated['user_id']);
        $method = PaymentMethod::from($validated['method']);
        $confirmImmediately = $request->boolean('confirm_immediately', $method !== PaymentMethod::CHEQUE);

        $payment = $this->paymentService->recordPayLaterRepayment(
            userId: $targetUser->id,
            amount: (float) $validated['amount'],
            method: $method,
            recordedBy: (int) auth()->id(),
            transactionReference: $validated['transaction_reference'] ?? null,
            notes: $validated['notes'] ?? null,
            idempotencyKey: $validated['idempotency_key'] ?? ('pl_offline:' . auth()->id() . ':' . Str::uuid()),
            confirmImmediately: $confirmImmediately,
        );

        if ($payment->status === PaymentStatus::PAID) {
            $newBalance = $this->payLater->getBalance($targetUser->id);
            DB::afterCommit(function () use ($targetUser, $payment, $newBalance) {
                $targetUser->notifySafely(new PayLaterNotification(
                    event: 'repayment_received',
                    title: 'Pay Later Repayment Recorded',
                    message: '₹' . number_format((float) $payment->amount, 2) . " received ({$payment->receipt_number}).",
                    amount: (float) $payment->amount,
                    balanceAfter: $newBalance,
                    url: "/pay-later/receipts/{$payment->id}",
                ));
            });

            return redirect()->route('admin.pay-later.show', $targetUser->id)
                ->with('success', 'Repayment ₹' . number_format((float) $payment->amount, 2) . " recorded! Receipt: {$payment->receipt_number}");
        }

        return redirect()->route('admin.pay-later.show', $targetUser->id)
            ->with('success', 'Pending cheque repayment recorded. Confirm once cleared.');
    }

    public function confirmPayment(Payment $payment): RedirectResponse
    {
        $confirmed = $this->paymentService->confirmPendingPayment($payment, (int) auth()->id());

        return back()->with('success', "Payment confirmed! Receipt: {$confirmed->receipt_number}");
    }

    public function reversePayment(Request $request, Payment $payment): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:255',
        ]);

        $this->paymentService->reversePayment($payment, (int) auth()->id(), $validated['reason']);

        return back()->with('success', 'Pay Later repayment reversed.');
    }

    public function receipts(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $receipts = Payment::with(['user:id,name,phone,role', 'recordedBy:id,name'])
            ->where('payment_scope', PaymentScope::PAY_LATER->value)
            ->whereNotNull('receipt_number')
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('receipt_number', 'like', "%{$search}%")
                        ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%"));
                });
            })
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Admin/PayLater/Receipts', [
            'receipts' => $receipts,
            'filters' => ['search' => $search],
        ]);
    }

    public function showReceipt(Payment $payment): Response
    {
        return Inertia::render('Account/Receipt', PayLaterController::buildReceiptProps($payment));
    }

    public function refunds(): Response
    {
        $refunds = Refund::with(['user:id,name,role', 'payment:id,receipt_number', 'processor:id,name'])
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        $refundableUsers = User::whereIn('role', [UserRole::USER->value, UserRole::RETAILER->value])
            ->orderBy('name')
            ->get()
            ->map(function (User $u) {
                $bal = $this->payLater->getBalance($u->id);
                return [
                    'id' => $u->id,
                    'name' => $u->name,
                    'role' => $u->role?->value ?? (string) $u->role,
                    'refundable_balance' => $bal > 0 ? $bal : 0.0,
                ];
            })
            ->filter(fn (array $row) => $row['refundable_balance'] > 0)
            ->values();

        return Inertia::render('Admin/PayLater/Refunds', [
            'refunds' => $refunds,
            'refundableUsers' => $refundableUsers,
        ]);
    }

    public function storeRefund(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'amount' => 'required|numeric|min:1|max:5000000',
            'refund_method' => 'required|string|in:CASH,UPI,BANK_TRANSFER,RAZORPAY,MANUAL',
            'reason' => 'required|string|max:500',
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
                paymentId: isset($validated['payment_id']) ? (int) $validated['payment_id'] : null,
                idempotencyKey: $validated['idempotency_key'] ?? null,
                completeImmediately: $request->boolean('complete_immediately', true),
            );
        } catch (\RuntimeException|\InvalidArgumentException $e) {
            return back()->with('error', $e->getMessage());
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
}
