<?php

namespace App\Http\Controllers;

use App\Enums\PaymentPurpose;
use App\Enums\UserRole;
use App\Models\LoyaltyTransaction;
use App\Models\Setting;
use App\Models\User;
use App\Services\LifetimeShoppingService;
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

class LoyaltyController extends Controller
{
    public function __construct(
        private RazorpayService $razorpay,
        private PaymentService $paymentService,
    ) {}

    public function index(LifetimeShoppingService $shoppingService): Response
    {
        $user = Auth::user();

        return Inertia::render('Customer/Loyalty', [
            'config' => Setting::getLoyaltyConfig(),
            'transactions' => $user->loyaltyTransactions()->latest()->take(25)->get(),
            'pendingPoints' => (int) $user->loyaltyTransactions()->where('type', 'ORDER_EARN_PENDING')->sum('points'),
            'shoppingProgress' => in_array($user->role, [UserRole::USER, UserRole::RETAILER], true)
                ? $shoppingService->getUserProgress($user)
                : null,
        ]);
    }

    public function createMembershipOrder(): JsonResponse
    {
        $user = Auth::user();
        if ($user->hasActiveMembership()) {
            return response()->json(['message' => 'Membership is already active.'], 422);
        }

        $config = Setting::getLoyaltyConfig();
        $fee = (float) $config['membership_fee'];

        if ($fee <= 0) {
            $this->activateMembershipForUser($user->id, $config, null, null);

            return response()->json(['activated' => true]);
        }

        return $this->createRazorpayOrderResponse($fee, 'mem_'.Str::random(10), PaymentPurpose::MEMBERSHIP_PURCHASE);
    }

    public function verifyMembership(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        try {
            $payment = $this->paymentService->verifyAndCaptureRazorpayPayment(
                gatewayOrderId: $validated['razorpay_order_id'],
                gatewayPaymentId: $validated['razorpay_payment_id'],
                gatewaySignature: $validated['razorpay_signature'],
                expectedUserId: (int) Auth::id(),
                expectedPurpose: PaymentPurpose::MEMBERSHIP_PURCHASE,
                verifySignature: true,
                notes: 'Membership activation payment',
            );
        } catch (\RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $tx = LoyaltyTransaction::where('gateway_payment_id', $payment->gateway_payment_id)
            ->where('type', 'MEMBERSHIP')
            ->first();
        $points = (int) ($tx?->points ?? 0);

        return back()->with('success', "Membership activated! {$points} loyalty points added.");
    }

    public function createTopupOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:1|max:50000',
        ]);

        return $this->createRazorpayOrderResponse((float) $validated['amount'], 'topup_'.Str::random(10), PaymentPurpose::LOYALTY_TOPUP);
    }

    public function verifyTopup(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'razorpay_order_id' => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        try {
            $payment = $this->paymentService->verifyAndCaptureRazorpayPayment(
                gatewayOrderId: $validated['razorpay_order_id'],
                gatewayPaymentId: $validated['razorpay_payment_id'],
                gatewaySignature: $validated['razorpay_signature'],
                expectedUserId: (int) Auth::id(),
                expectedPurpose: PaymentPurpose::LOYALTY_TOPUP,
                verifySignature: true,
                notes: 'Loyalty points top-up payment',
            );
        } catch (\RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $tx = LoyaltyTransaction::where('gateway_payment_id', $payment->gateway_payment_id)
            ->where('type', 'TOPUP')
            ->first();
        $points = (int) ($tx?->points ?? 0);

        return back()->with('success', "{$points} loyalty points added to your wallet!");
    }

    private function activateMembershipForUser(int $userId, array $config, ?string $orderId, ?string $paymentId): int
    {
        return DB::transaction(function () use ($userId, $config, $orderId, $paymentId) {
            $user = User::where('id', $userId)->lockForUpdate()->firstOrFail();
            if ($user->hasActiveMembership()) {
                return 0;
            }

            $isFirstTime = $user->membership_paid_at === null;
            $pointsToCredit = $isFirstTime
                ? (int) $config['membership_bonus_points']
                : (int) round((float) $config['membership_fee'] * (int) $config['points_per_rupee']);

            $user->update([
                'is_member' => true,
                'membership_paid_at' => now(),
                'membership_expires_at' => now()->addMonth(),
                'loyalty_points' => $user->loyalty_points + $pointsToCredit,
            ]);

            LoyaltyTransaction::create([
                'user_id' => $user->id,
                'type' => 'MEMBERSHIP',
                'points' => $pointsToCredit,
                'amount' => $config['membership_fee'],
                'description' => $isFirstTime
                    ? 'Monthly membership plan activation'
                    : 'Monthly membership renewal',
                'gateway_order_id' => $orderId,
                'gateway_payment_id' => $paymentId,
            ]);

            return $pointsToCredit;
        });
    }

    private function createRazorpayOrderResponse(float $amountInRupees, string $receipt, PaymentPurpose $purpose): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();

        try {
            $rzpOrder = $this->razorpay->createOrder($amountInRupees, $receipt, [
                'purpose' => $purpose->value,
                'user_id' => $user->id,
            ]);

            $this->paymentService->createRazorpayIntent(
                userId: $user->id,
                purpose: $purpose,
                expectedAmountPaise: PayLaterService::toPaise($amountInRupees),
                gatewayOrderId: $rzpOrder['order_id'],
                currency: $rzpOrder['currency'] ?? 'INR',
                metadata: ['user_id' => $user->id],
                notes: "Razorpay {$purpose->value} initiated",
            );

            return response()->json($rzpOrder);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }
}
