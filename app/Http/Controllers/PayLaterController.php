<?php

namespace App\Http\Controllers;

use App\Enums\PaymentMethod;
use App\Enums\PaymentPurpose;
use App\Enums\PaymentScope;
use App\Models\Order;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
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
    ) {}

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

        if (! $summary['can_access_page']) {
            return response()->json(['message' => 'Pay Later is not active on your account.'], 403);
        }

        $amount = round((float) $validated['amount'], 2);

        try {
            $rzpOrder = $this->razorpay->createOrder(
                $amount,
                'pl_rcpt_'.Str::random(10),
                ['purpose' => 'pay_later_repayment', 'user_id' => $user->id]
            );
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        $this->paymentService->createRazorpayIntent(
            userId: $user->id,
            purpose: PaymentPurpose::PAY_LATER_REPAYMENT,
            expectedAmountPaise: PayLaterService::toPaise($amount),
            gatewayOrderId: $rzpOrder['order_id'],
            currency: $rzpOrder['currency'] ?? 'INR',
            metadata: ['user_id' => $user->id],
            notes: 'Online Pay Later repayment initiated',
        );

        return response()->json($rzpOrder);
    }

    public function verifyRazorpayPayment(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        /** @var User $user */
        $user = Auth::user();

        try {
            $payment = $this->paymentService->verifyAndCaptureRazorpayPayment(
                gatewayOrderId: $validated['razorpay_order_id'],
                gatewayPaymentId: $validated['razorpay_payment_id'],
                gatewaySignature: $validated['razorpay_signature'],
                expectedUserId: $user->id,
                expectedPurpose: PaymentPurpose::PAY_LATER_REPAYMENT,
                verifySignature: true,
                notes: 'Online Pay Later repayment',
            );
        } catch (\RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $newBalance = $this->payLater->getBalance($user->id);

        DB::afterCommit(function () use ($user, $payment, $newBalance) {
            $user->notifySafely(new PayLaterNotification(
                event: 'repayment_received',
                title: 'Pay Later Repayment Successful',
                message: '₹'.number_format((float) $payment->amount, 2)." received ({$payment->receipt_number}).",
                amount: (float) $payment->amount,
                balanceAfter: $newBalance,
                url: '/pay-later',
            ));
        });

        return back()->with('success', 'Repayment of ₹'.number_format((float) $payment->amount, 2).' received!');
    }
}
