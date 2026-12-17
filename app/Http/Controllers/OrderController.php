<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentPurpose;
use App\Enums\PaymentStatus;
use App\Models\Address;
use App\Models\Cart;
use App\Models\Coupon;
use App\Models\LoyaltyTransaction;
use App\Models\Offer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\NewOrderReceivedNotification;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    public function __construct(
        private RazorpayService $razorpay,
        private PaymentService $paymentService,
        private PayLaterService $payLater,
    ) {}

    public function applyCoupon(Request $request): JsonResponse
    {
        $request->validate([
            'code' => 'required|string|max:50',
        ]);

        $cart = Cart::getFormattedCart(Auth::user());
        if (empty($cart)) {
            return response()->json(['message' => 'Your cart is empty.'], 422);
        }

        $code = strtoupper(trim($request->input('code')));
        $coupon = Coupon::where('code', $code)->first();

        if (! $coupon) {
            return response()->json(['message' => 'Invalid coupon code.'], 422);
        }

        $itemsTotal = (float) collect($cart)->sum(fn ($i) => $i['price'] * $i['quantity']);
        if ($error = $coupon->isValidForAmount($itemsTotal, Auth::user())) {
            return response()->json(['message' => $error], 422);
        }

        return response()->json([
            'code' => $coupon->code,
            'type' => $coupon->type,
            'value' => (float) $coupon->value,
            'discount' => $coupon->calculateDiscount($itemsTotal),
            'message' => "Coupon {$coupon->code} applied!",
        ]);
    }

    public function createRazorpayOrder(Request $request): JsonResponse
    {
        $user = Auth::user();
        if ($user?->needsMembershipToOrder()) {
            return response()->json(['message' => 'Membership plan is required before placing orders.'], 403);
        }
        if ($user && ! $user->canPlaceOrder()) {
            return response()->json(['message' => 'Retailer KYC approval is required before you can place orders.'], 403);
        }

        $request->validate([
            'address_id' => 'required|exists:addresses,id',
            'points_to_use' => 'nullable|integer|min:0',
            'coupon_code' => 'nullable|string|max:50',
        ]);

        $cart = Cart::getFormattedCart($user);
        if (empty($cart)) {
            return response()->json(['message' => 'Cart is empty.'], 422);
        }

        Address::where('user_id', Auth::id())->findOrFail($request->input('address_id'));

        $variants = ProductVariant::whereIn('id', collect($cart)->pluck('id'))->get()->keyBy('id');
        foreach ($cart as $item) {
            $variant = $variants->get($item['id']);
            if (! $variant) {
                return response()->json(['message' => "{$item['name']} is unavailable."], 422);
            }
        }

        try {
            $pricing = $this->calculateOrderPricing(
                $cart,
                $user,
                (int) $request->input('points_to_use', 0),
                $request->input('coupon_code')
            );
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($pricing['payable_total'] <= 0) {
            return response()->json(['free' => true, 'payable' => 0]);
        }

        try {
            $rzpOrder = $this->razorpay->createOrder(
                (float) $pricing['payable_total'],
                'rcpt_'.Str::random(12),
                ['purpose' => PaymentPurpose::ORDER_CHECKOUT->value, 'user_id' => $user->id]
            );

            $this->paymentService->createRazorpayIntent(
                userId: $user->id,
                purpose: PaymentPurpose::ORDER_CHECKOUT,
                expectedAmountPaise: PayLaterService::toPaise($pricing['payable_total']),
                gatewayOrderId: $rzpOrder['order_id'],
                currency: $rzpOrder['currency'] ?? 'INR',
                metadata: [
                    'address_id' => (int) $request->input('address_id'),
                    'points_to_use' => (int) $pricing['points_used'],
                    'coupon_code' => $pricing['coupon']?->code,
                ],
                notes: 'Online checkout payment initiated',
            );

            return response()->json($rzpOrder);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }
    }

    public function store(Request $request): RedirectResponse
    {
        $user = Auth::user();
        if ($user?->needsMembershipToOrder()) {
            return redirect()->route('checkout')->with('error', 'Membership plan is required before you can place orders.');
        }
        if ($user && ! $user->canPlaceOrder()) {
            return redirect()->route('checkout')->with('error', 'Retailer KYC approval is required before you can place orders.');
        }

        $request->validate([
            'address_id' => 'required|exists:addresses,id',
            'payment_method' => 'nullable|in:COD,ONLINE,PAY_LATER',
            'points_to_use' => 'nullable|integer|min:0',
            'coupon_code' => 'nullable|string|max:50',
            'razorpay_order_id' => 'nullable|string',
            'razorpay_payment_id' => 'nullable|string',
            'razorpay_signature' => 'nullable|string',
        ]);

        $cart = Cart::getFormattedCart($user);
        if (empty($cart)) {
            return redirect()->route('home')->with('error', 'Cart is empty');
        }

        $address = Address::where('user_id', Auth::id())
            ->findOrFail($request->input('address_id'));

        $paymentMethod = $request->input('payment_method', PaymentMethod::COD->value);
        $chosenMethod = PaymentMethod::tryFrom((string) $paymentMethod) ?? PaymentMethod::COD;
        $capturedPayment = null;

        try {
            if ($chosenMethod === PaymentMethod::ONLINE && $request->filled('razorpay_payment_id')) {
                $capturedPayment = $this->paymentService->verifyAndCaptureRazorpayPayment(
                    gatewayOrderId: (string) $request->input('razorpay_order_id'),
                    gatewayPaymentId: (string) $request->input('razorpay_payment_id'),
                    gatewaySignature: (string) $request->input('razorpay_signature'),
                    expectedUserId: (int) $user->id,
                    expectedPurpose: PaymentPurpose::ORDER_CHECKOUT,
                    verifySignature: true,
                );
            }

            $order = DB::transaction(function () use ($cart, $address, $chosenMethod, $capturedPayment, $request) {
                $lockedUser = User::where('id', Auth::id())->lockForUpdate()->firstOrFail();
                $pricing = $this->calculateOrderPricing(
                    $cart,
                    $lockedUser,
                    (int) $request->input('points_to_use', 0),
                    $request->input('coupon_code'),
                    true
                );

                $isOnline = $chosenMethod === PaymentMethod::ONLINE && $pricing['payable_total'] > 0;
                $isPayLater = $chosenMethod === PaymentMethod::PAY_LATER;

                if ($isOnline) {
                    if (! $capturedPayment) {
                        throw new \RuntimeException('Payment verification failed. Please try again.');
                    }

                    $expectedPaise = $capturedPayment->expected_amount_paise ?? PayLaterService::toPaise($capturedPayment->amount);
                    if (PayLaterService::toPaise($pricing['payable_total']) !== $expectedPaise) {
                        throw new \RuntimeException('Order total changed after payment initiation. Captured payment flagged for reconciliation.');
                    }
                }

                $variants = ProductVariant::whereIn('id', collect($cart)->pluck('id'))
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($cart as $item) {
                    $variant = $variants->get($item['id']);
                    if (! $variant) {
                        throw new \RuntimeException("{$item['name']} is unavailable.");
                    }
                }

                $order = Order::create([
                    'user_id' => $lockedUser->id,
                    'address_id' => $address->id,
                    'total_amount' => $pricing['payable_total'],
                    'paid_amount' => 0,
                    'subtotal' => $pricing['items_total'],
                    'discount' => $pricing['total_discount'],
                    'coupon_code' => $pricing['coupon']?->code,
                    'coupon_discount' => $pricing['coupon_discount'],
                    'offer_id' => $pricing['offer']?->id,
                    'offer_title' => $pricing['offer']?->title,
                    'offer_discount' => $pricing['offer_discount'],
                    'points_used' => $pricing['points_used'],
                    'delivery_fee' => $pricing['delivery_fee'],
                    'order_number' => 'TMP-'.Str::uuid(),
                    'address' => $address->toArray(),
                    'status' => OrderStatus::PENDING,
                    'payment_status' => $pricing['payable_total'] <= 0 ? PaymentStatus::PAID : PaymentStatus::PENDING,
                    'payment_method' => $isOnline
                        ? PaymentMethod::ONLINE
                        : ($isPayLater ? PaymentMethod::PAY_LATER : PaymentMethod::COD),
                ]);

                $orderNumber = 'ORD'.str_pad((string) $order->id, 8, '0', STR_PAD_LEFT);
                $order->update(['order_number' => $orderNumber]);

                if ($isOnline) {
                    $this->paymentService->verifyAndCaptureRazorpayPayment(
                        gatewayOrderId: (string) $capturedPayment->gateway_order_id,
                        gatewayPaymentId: (string) $capturedPayment->gateway_payment_id,
                        expectedUserId: $lockedUser->id,
                        expectedPurpose: PaymentPurpose::ORDER_CHECKOUT,
                        orderId: $order->id,
                        gatewayPayload: $capturedPayment->payload,
                        verifySignature: false,
                        notes: "Online payment received for Order #{$orderNumber}",
                    );
                } elseif ($isPayLater) {
                    $this->payLater->placePayLaterOrder($order, $lockedUser->id);
                }

                if ($pricing['coupon']) {
                    $pricing['coupon']->increment('used_count');
                }

                LoyaltyTransaction::applyOrderLoyalty(
                    $lockedUser,
                    $order->id,
                    $orderNumber,
                    (int) $pricing['points_used'],
                    (float) $pricing['points_discount'],
                    (float) $pricing['payable_total']
                );

                foreach ($cart as $item) {
                    OrderItem::create([
                        'order_id' => $order->id,
                        'product_id' => $item['product_id'],
                        'variant_id' => $item['id'],
                        'product_name' => $item['name'],
                        'variant_name' => $item['unit_size'],
                        'quantity' => $item['quantity'],
                        'price' => $item['price'],
                        'total' => $item['price'] * $item['quantity'],
                    ]);

                    $variants->get($item['id'])->decrement('stock', $item['quantity']);
                }

                return $order;
            });
        } catch (\RuntimeException $e) {
            if ($capturedPayment && $capturedPayment->order_id === null) {
                $capturedPayment->update([
                    'reconciliation_status' => 'NEEDS_ORDER_RECOVERY',
                    'notes' => 'Captured payment requires order recovery/refund: '.$e->getMessage(),
                ]);
            }

            return redirect()->route('checkout')->with('error', $e->getMessage());
        }

        Cart::clearFor($user);

        User::notifyAdmins(new NewOrderReceivedNotification($order, $user), 'orders');

        return redirect()->route('ordersuccess', ['order' => $order->order_number]);
    }

    private function calculateOrderPricing(array $cart, User $user, int $requestedPoints, ?string $couponCode = null, bool $lockCoupon = false): array
    {
        $itemsTotal = (float) collect($cart)->sum(fn ($i) => $i['price'] * $i['quantity']);
        $deliveryFee = Setting::calculateDeliveryFee($itemsTotal);

        $coupon = null;
        $couponDiscount = 0.0;

        if ($couponCode && trim($couponCode) !== '') {
            $query = Coupon::where('code', strtoupper(trim($couponCode)));
            if ($lockCoupon) {
                $query->lockForUpdate();
            }
            $coupon = $query->first();

            if (! $coupon) {
                throw new \RuntimeException('Invalid coupon code.');
            }
            if ($error = $coupon->isValidForAmount($itemsTotal, Auth::user())) {
                throw new \RuntimeException($error);
            }

            $couponDiscount = $coupon->calculateDiscount($itemsTotal);
        }

        $bestOffer = Offer::bestApplicableOffer($cart, $user);
        $offer = $bestOffer['offer'] ?? null;
        $offerDiscount = (float) ($bestOffer['discount'] ?? 0.0);

        $afterCouponTotal = max(0, ($itemsTotal + $deliveryFee) - $couponDiscount - $offerDiscount);

        $config = Setting::getLoyaltyConfig();
        $pointsPerRupee = $config['points_per_rupee'];

        $maxPointsForOrder = (int) floor($afterCouponTotal * $pointsPerRupee);
        $maxUsablePoints = min((int) $user->loyalty_points, $maxPointsForOrder);
        $pointsUsed = max(0, min($requestedPoints, $maxUsablePoints));

        $pointsDiscount = round($pointsUsed / $pointsPerRupee, 2);
        $payableTotal = max(0, round($afterCouponTotal - $pointsDiscount, 2));

        return [
            'items_total' => $itemsTotal,
            'delivery_fee' => $deliveryFee,
            'offer' => $offer,
            'offer_discount' => $offerDiscount,
            'coupon' => $coupon,
            'coupon_discount' => $couponDiscount,
            'points_used' => $pointsUsed,
            'points_discount' => $pointsDiscount,
            'total_discount' => round($offerDiscount + $couponDiscount + $pointsDiscount, 2),
            'payable_total' => $payableTotal,
        ];
    }
}
