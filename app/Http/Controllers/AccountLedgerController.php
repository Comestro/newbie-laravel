<?php

namespace App\Http\Controllers;

use App\Enums\PaymentStatus;
use App\Models\AccountTransaction;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\AccountLedgerNotification;
use App\Services\AccountLedgerService;
use App\Services\PaymentService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AccountLedgerController extends Controller
{
    public function __construct(
        private AccountLedgerService $ledger,
        private PaymentService $paymentService,
        private RazorpayService $razorpay,
    ) {
    }

    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = Auth::user();
        $from = $request->query('from');
        $to = $request->query('to');
        $type = $request->query('type');

        $transactions = AccountTransaction::with(['order:id,order_number', 'payment:id,receipt_number', 'refund:id,refund_number'])
            ->where('user_id', $user->id)
            ->when($type, fn ($q) => $q->where('type', $type))
            ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString();

        $payments = Payment::with('order:id,order_number')
            ->where('user_id', $user->id)
            ->latest('id')
            ->paginate(10, ['*'], 'payments_page')
            ->withQueryString();

        $refunds = Refund::with('order:id,order_number')
            ->where('user_id', $user->id)
            ->latest('id')
            ->take(20)
            ->get();

        return Inertia::render('Account/MyKhata', [
            'summary' => $this->ledger->getSummary($user->id),
            'transactions' => $transactions,
            'payments' => $payments,
            'refunds' => $refunds,
            'filters' => [
                'from' => $from,
                'to' => $to,
                'type' => $type,
            ],
        ]);
    }

    public function createRazorpayOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:1|max:500000',
        ]);

        /** @var User $user */
        $user = Auth::user();

        try {
            return response()->json($this->razorpay->createOrder(
                (float) $validated['amount'],
                'acct_' . $user->id . '_' . Str::random(8),
                ['purpose' => 'account_payment', 'user_id' => $user->id]
            ));
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }

    public function verifyRazorpayPayment(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:1|max:500000',
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        if (!$this->razorpay->verifySignature(
            $validated['razorpay_order_id'],
            $validated['razorpay_payment_id'],
            $validated['razorpay_signature']
        )) {
            return back()->with('error', 'Account payment verification failed.');
        }

        /** @var User $user */
        $user = Auth::user();

        $payment = $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: (float) $validated['amount'],
            gatewayOrderId: $validated['razorpay_order_id'],
            gatewayPaymentId: $validated['razorpay_payment_id'],
            gatewaySignature: $validated['razorpay_signature'],
            notes: 'Online account payment via Razorpay',
        );

        $newBalance = $this->ledger->getBalance($user->id);

        DB::afterCommit(function () use ($user, $payment, $newBalance) {
            $user->notifySafely(new AccountLedgerNotification(
                event: 'payment_received',
                title: 'Account Payment Received',
                message: '₹' . number_format((float) $payment->amount, 2) . " received ({$payment->receipt_number}).",
                amount: (float) $payment->amount,
                balanceAfter: $newBalance,
                url: "/my-khata/receipts/{$payment->id}",
            ));
        });

        return back()->with('success', 'Payment of ₹' . number_format((float) $payment->amount, 2) . " received! Receipt: {$payment->receipt_number}");
    }

    public function receipt(Payment $payment): Response
    {
        $user = Auth::user();
        if ((int) $payment->user_id !== (int) $user->id && !$user->canAccessAdmin()) {
            abort(403);
        }

        return Inertia::render('Account/Receipt', self::buildReceiptProps($payment));
    }

    public function statement(Request $request): Response
    {
        /** @var User $user */
        $user = Auth::user();

        return Inertia::render('Account/Statement', self::buildStatementProps($user, $request));
    }

    /**
     * @return array<string, mixed>
     */
    public static function buildReceiptProps(Payment $payment): array
    {
        $payment->loadMissing(['user.retailerProfile', 'order:id,order_number', 'recordedBy:id,name']);
        $ledgerTx = AccountTransaction::where('payment_id', $payment->id)
            ->where('type', 'PAYMENT')
            ->first();

        $balanceAfter = $ledgerTx ? (float) $ledgerTx->balance_after : app(AccountLedgerService::class)->getBalance((int) $payment->user_id);
        $balanceBefore = $ledgerTx ? round($balanceAfter - (float) $ledgerTx->credit, 2) : $balanceAfter;

        return [
            'payment' => $payment,
            'business' => Setting::getBusinessConfig(),
            'balanceBefore' => $balanceBefore,
            'balanceAfter' => $balanceAfter,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function buildStatementProps(User $user, Request $request): array
    {
        $user->loadMissing('retailerProfile');
        $from = $request->query('from');
        $to = $request->query('to');

        $openingPaise = 0;
        if ($from) {
            $prior = AccountTransaction::where('user_id', $user->id)
                ->whereDate('created_at', '<', $from)
                ->get(['credit', 'debit']);
            foreach ($prior as $row) {
                $openingPaise += AccountLedgerService::toPaise($row->credit) - AccountLedgerService::toPaise($row->debit);
            }
        }

        $entries = AccountTransaction::with(['order:id,order_number', 'payment:id,receipt_number', 'refund:id,refund_number'])
            ->where('user_id', $user->id)
            ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
            ->orderBy('id')
            ->get();

        $periodDebitPaise = 0;
        $periodCreditPaise = 0;
        foreach ($entries as $entry) {
            $periodDebitPaise += AccountLedgerService::toPaise($entry->debit);
            $periodCreditPaise += AccountLedgerService::toPaise($entry->credit);
        }

        $closingPaise = $openingPaise + $periodCreditPaise - $periodDebitPaise;

        return [
            'accountUser' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role?->value ?? (string) $user->role,
                'shop_name' => $user->retailerProfile?->shop_name,
                'gst_number' => $user->retailerProfile?->gst_number,
            ],
            'business' => Setting::getBusinessConfig(),
            'filters' => ['from' => $from, 'to' => $to],
            'openingBalance' => round($openingPaise / 100, 2),
            'closingBalance' => round($closingPaise / 100, 2),
            'totalDebits' => round($periodDebitPaise / 100, 2),
            'totalCredits' => round($periodCreditPaise / 100, 2),
            'entries' => $entries,
        ];
    }
}
