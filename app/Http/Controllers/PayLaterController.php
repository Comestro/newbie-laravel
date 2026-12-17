<?php

namespace App\Http\Controllers;

use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\PayLaterNotification;
use App\Services\PayLaterService;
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

class PayLaterController extends Controller
{
    public function __construct(
        private PayLaterService $payLater,
        private PaymentService $paymentService,
        private RazorpayService $razorpay,
    ) {
    }

    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = Auth::user();
        $summary = $this->payLater->getSummary($user);

        $orders = Order::where('user_id', $user->id)
            ->where('payment_method', PaymentMethod::PAY_LATER->value)
            ->latest('id')
            ->take(20)
            ->get();

        $payments = Payment::where('user_id', $user->id)
            ->where('payment_scope', PaymentScope::PAY_LATER->value)
            ->latest('id')
            ->take(20)
            ->get();

        $transactions = PayLaterTransaction::with(['order:id,order_number', 'payment:id,receipt_number'])
            ->where('user_id', $user->id)
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Account/PayLater', [
            'summary' => $summary,
            'orders' => $orders,
            'payments' => $payments,
            'transactions' => $transactions,
        ]);
    }

    public function createRazorpayOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:1|max:5000000',
        ]);

        /** @var User $user */
        $user = Auth::user();
        $summary = $this->payLater->getSummary($user);

        if (!$summary['can_access_page']) {
            return response()->json(['message' => 'Pay Later is not active on your account.'], 403);
        }

        $amount = round((float) $validated['amount'], 2);

        try {
            $rzpOrder = $this->razorpay->createOrder(
                $amount,
                'pl_rcpt_' . Str::random(10),
                ['purpose' => 'pay_later_repayment', 'user_id' => $user->id]
            );
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        Payment::create([
            'order_id' => null,
            'user_id' => $user->id,
            'payment_scope' => PaymentScope::PAY_LATER,
            'gateway' => 'razorpay',
            'method' => PaymentMethod::ONLINE,
            'status' => PaymentStatus::PENDING,
            'amount' => $amount,
            'currency' => 'INR',
            'gateway_order_id' => $rzpOrder['order_id'],
            'idempotency_key' => 'rzp_order:' . $rzpOrder['order_id'],
            'notes' => 'Online Pay Later repayment initiated',
        ]);

        return response()->json($rzpOrder);
    }

    public function verifyRazorpayPayment(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:1|max:5000000',
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        /** @var User $user */
        $user = Auth::user();

        $pendingPayment = Payment::where('gateway', 'razorpay')
            ->where('gateway_order_id', $validated['razorpay_order_id'])
            ->where('payment_scope', PaymentScope::PAY_LATER->value)
            ->first();

        if ($pendingPayment && (int) $pendingPayment->user_id !== (int) $user->id) {
            abort(403, 'Unauthorized payment verification.');
        }

        if (!$this->razorpay->verifySignature(
            $validated['razorpay_order_id'],
            $validated['razorpay_payment_id'],
            $validated['razorpay_signature']
        )) {
            if ($pendingPayment && $pendingPayment->status === PaymentStatus::PENDING) {
                $pendingPayment->update(['status' => PaymentStatus::FAILED]);
            }

            return back()->with('error', 'Payment signature verification failed.');
        }

        $expectedAmount = $pendingPayment ? (float) $pendingPayment->amount : (float) $validated['amount'];
        if ($pendingPayment && PayLaterService::toPaise($expectedAmount) !== PayLaterService::toPaise($validated['amount'])) {
            return back()->with('error', 'Payment amount mismatch detected.');
        }

        $payment = $this->paymentService->confirmRazorpayPayment(
            userId: $user->id,
            amount: $expectedAmount,
            gatewayOrderId: $validated['razorpay_order_id'],
            gatewayPaymentId: $validated['razorpay_payment_id'],
            gatewaySignature: $validated['razorpay_signature'],
            orderId: null,
            notes: 'Online Pay Later repayment',
        );

        $newBalance = $this->payLater->getBalance($user->id);

        DB::afterCommit(function () use ($user, $payment, $newBalance) {
            $user->notifySafely(new PayLaterNotification(
                event: 'repayment_received',
                title: 'Pay Later Repayment Successful',
                message: '₹' . number_format((float) $payment->amount, 2) . " received ({$payment->receipt_number}).",
                amount: (float) $payment->amount,
                balanceAfter: $newBalance,
                url: "/pay-later/receipts/{$payment->id}",
            ));
        });

        return back()->with('success', "Repayment of ₹" . number_format((float) $payment->amount, 2) . " received! Receipt: {$payment->receipt_number}");
    }

    public function receipt(Payment $payment): Response
    {
        if ((int) $payment->user_id !== (int) Auth::id()) {
            abort(403);
        }

        return Inertia::render('Account/Receipt', self::buildReceiptProps($payment));
    }

    public static function buildReceiptProps(Payment $payment): array
    {
        $payment->load(['user.retailerProfile', 'order:id,order_number', 'recordedBy:id,name']);
        $tx = PayLaterTransaction::where('payment_id', $payment->id)
            ->where('type', 'PAYMENT')
            ->first();

        $balanceAfter = $tx ? (float) $tx->balance_after : app(PayLaterService::class)->getBalance((int) $payment->user_id);
        $balanceBefore = $tx
            ? round($balanceAfter - (float) $payment->amount, 2)
            : $balanceAfter;

        return [
            'payment' => $payment,
            'business' => Setting::getBusinessDetails(),
            'balanceBefore' => $balanceBefore,
            'balanceAfter' => $balanceAfter,
        ];
    }
}
