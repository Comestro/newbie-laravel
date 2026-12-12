<?php

namespace App\Http\Controllers;

use App\Actions\CreateOrderAction;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Http\Requests\Retailer\StoreRetailerOrderRequest;
use App\Models\Address;
use App\Models\Cart;
use App\Models\CoinSetting;
use App\Models\CoinTransaction;
use App\Models\Coupon;
use App\Models\LedgerEntry;
use App\Models\LoyaltyTransaction;
use App\Models\Offer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\NewOrderReceivedNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class RetailerController extends Controller
{
    public function dashboard(): Response
    {
        /** @var User $user */
        $user = Auth::user()->load('retailerProfile');
        $profile = $user->retailerProfile;

        $ordersQuery = Order::where('user_id', $user->id);

        $stats = [
            'totalOrders' => (clone $ordersQuery)->count(),
            'pendingOrders' => (clone $ordersQuery)->whereIn('status', [
                OrderStatus::PENDING->value,
                OrderStatus::CONFIRMED->value,
                OrderStatus::PROCESSING->value,
                OrderStatus::SHIPPED->value,
            ])->count(),
            'deliveredOrders' => (clone $ordersQuery)->where('status', OrderStatus::DELIVERED->value)->count(),
            'totalSpent' => (float) (clone $ordersQuery)->where('status', '!=', OrderStatus::CANCELLED->value)->sum('total_amount'),
        ];

        $products = Product::query()
            ->active()
            ->with([
                'category',
                'retailerMoqs' => fn ($q) => $profile ? $q->where('retailer_profile_id', $profile->id) : $q->whereRaw('1 = 0'),
            ])
            ->orderBy('name')
            ->get()
            ->map(function (Product $product) use ($profile): array {
                $override = $profile ? $product->retailerMoqs->first() : null;

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'sku' => $product->sku,
                    'unit' => $product->unit ?: 'unit',
                    'category_name' => $product->category?->name ?? 'General',
                    'price' => $product->effectivePriceFor($profile),
                    'min_qty' => $product->effectiveMinQtyFor($profile),
                    'global_min_qty' => max(1, (int) ($product->default_min_qty ?? 1)),
                    'is_custom_moq' => $override !== null,
                    'is_custom_price' => $override !== null && $override->custom_price !== null,
                ];
            })
            ->values();

        $orders = Order::query()
            ->where('user_id', $user->id)
            ->with(['items', 'invoice'])
            ->latest()
            ->take(50)
            ->get()
            ->map(fn (Order $order): array => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status instanceof \BackedEnum ? $order->status->value : (string) $order->status,
                'total_amount' => round((float) $order->total_amount, 2),
                'notes' => $order->notes,
                'is_b2b' => (bool) $order->is_b2b,
                'has_invoice' => $order->invoice !== null,
                'created_at' => $order->created_at?->toISOString(),
                'items' => $order->items->map(fn (OrderItem $item): array => [
                    'id' => $item->id,
                    'product_name' => $item->product_name,
                    'unit' => $item->unit ?: $item->variant_name,
                    'quantity' => (int) $item->quantity,
                    'price' => round((float) $item->price, 2),
                    'total' => round((float) $item->total, 2),
                ])->values(),
            ]);

        $ledgerEntries = $profile
            ? LedgerEntry::query()
                ->where('retailer_profile_id', $profile->id)
                ->with(['order', 'payment'])
                ->latest('id')
                ->take(100)
                ->get()
                ->map(fn (LedgerEntry $entry): array => [
                    'id' => $entry->id,
                    'type' => $entry->type->value,
                    'entry_type' => $entry->entry_type->value,
                    'amount' => round((float) $entry->amount, 2),
                    'balance_after' => round((float) $entry->balance_after, 2),
                    'description' => $entry->description,
                    'order_number' => $entry->order?->order_number,
                    'payment_number' => $entry->payment?->payment_number,
                    'payment_method' => $entry->payment?->method?->value,
                    'recorded_at' => ($entry->recorded_at ?? $entry->created_at)?->toISOString(),
                ])
                ->values()
            : collect();

        $coinTransactions = $profile
            ? CoinTransaction::query()
                ->where('retailer_profile_id', $profile->id)
                ->latest('id')
                ->take(50)
                ->get()
                ->map(fn (CoinTransaction $tx): array => [
                    'id' => $tx->id,
                    'type' => $tx->type->value,
                    'coins' => (int) $tx->coins,
                    'balance_after' => (int) $tx->balance_after,
                    'description' => $tx->description,
                    'created_at' => $tx->created_at?->toISOString(),
                ])
                ->values()
            : collect();

        $coinSetting = CoinSetting::current();

        return Inertia::render('Retailer/Dashboard', [
            'stats' => $stats,
            'retailer' => [
                'id' => $profile?->id,
                'shop_name' => $profile?->shop_name ?? $user->name,
                'phone' => $profile?->phone ?: $user->phone,
                'kyc_status' => $profile?->status ?? 'PENDING',
                'can_place_order' => $user->isKycApproved(),
                'current_balance' => round((float) ($profile?->current_balance ?? 0), 2),
                'due_amount' => $profile ? $profile->dueAmount() : 0.0,
                'advance_amount' => $profile ? $profile->advanceAmount() : 0.0,
                'balance_status' => $profile ? $profile->balanceStatus() : 'SETTLED',
                'coin_balance' => (int) ($profile?->coin_balance ?? 0),
            ],
            'products' => $products,
            'orders' => $orders,
            'ledgerEntries' => $ledgerEntries,
            'coinTransactions' => $coinTransactions,
            'coinSettings' => [
                'coins_per_amount' => (int) $coinSetting->coins_per_amount,
                'amount_step' => (float) $coinSetting->amount_step,
                'cash_bonus_multiplier' => (float) $coinSetting->cash_bonus_multiplier,
                'milestone_amount' => $coinSetting->milestone_amount !== null ? (float) $coinSetting->milestone_amount : null,
                'milestone_bonus_coins' => (int) $coinSetting->milestone_bonus_coins,
                'is_active' => (bool) $coinSetting->is_active,
            ],
            'shopName' => $profile?->shop_name,
            'kycStatus' => $profile?->status ?? 'PENDING',
            'canPlaceOrder' => $user->isKycApproved(),
        ]);
    }

    public function storeDashboardOrder(StoreRetailerOrderRequest $request, CreateOrderAction $createOrderAction): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user()->load('retailerProfile');
        $profile = $user->retailerProfile;

        if ($profile === null) {
            return back()->with('error', 'Retailer profile not found.');
        }

        $validated = $request->validated();

        $order = $createOrderAction->execute(
            retailerProfile: $profile,
            items: $validated['items'],
            actor: $user,
            notes: $validated['notes'] ?? null,
        );

        User::notifyAdmins(new NewOrderReceivedNotification($order, $user), 'orders');

        return redirect()
            ->route('retailer.dashboard')
            ->with(
                'success',
                "Order #{$order->order_number} placed! ₹".number_format((float) $order->total_amount, 2).' debited to your Khata.'
            );
    }

    public function quickOrder(): Response
    {
        /** @var User $user */
        $user = Auth::user()->load([
            'retailerProfile',
            'addresses' => fn ($q) => $q->orderByDesc('is_default')->latest(),
            'cart.items.variant.product',
        ]);

        $cartItems = [];
        if ($user->cart) {
            foreach ($user->cart->items as $item) {
                $variant = $item->variant;
                $product = $variant?->product;
                if (! $variant || ! $product || (int) $variant->stock <= 0) {
                    continue;
                }
                $cartItems[] = [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'product_name' => $product->name,
                    'unit_size' => $variant->unit_size ?: $variant->variant_name,
                    'price' => (float) ($variant->bulk_price ?? $variant->retail_price ?? 0),
                    'stock' => (int) $variant->stock,
                    'quantity' => min((int) $variant->stock, (int) $item->quantity),
                ];
            }
        }

        return Inertia::render('Retailer/QuickOrder', [
            'products' => Product::posCatalog(),
            'addresses' => $user->addresses,
            'cartItems' => $cartItems,
            'shopProfile' => [
                'shop_name' => $user->retailerProfile?->shop_name,
                'shop_address' => $user->retailerProfile?->shop_address,
                'status' => $user->retailerProfile?->status ?? 'PENDING',
            ],
            'deliveryConfig' => Setting::getDeliveryConfig(),
            'canPlaceOrder' => $user->canPlaceOrder(),
            'needsMembership' => $user->needsMembershipToOrder(),
        ]);
    }

    public function syncQuickCart(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();

        $validated = $request->validate([
            'items' => 'nullable|array',
            'items.*.variant_id' => 'required|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|integer|min:1',
        ]);

        $items = $validated['items'] ?? [];
        $cart = Cart::firstOrCreate(['user_id' => $user->id]);

        if (empty($items)) {
            $cart->items()->delete();

            return response()->json(['ok' => true]);
        }

        $variants = ProductVariant::whereIn('id', collect($items)->pluck('variant_id')->all())
            ->get()
            ->keyBy('id');

        $keptVariantIds = [];
        foreach ($items as $entry) {
            $variant = $variants->get((int) $entry['variant_id']);
            if (! $variant || (int) $variant->stock <= 0) {
                continue;
            }
            $qty = min((int) $variant->stock, max(1, (int) $entry['quantity']));
            $cart->items()->updateOrCreate(
                ['product_variant_id' => $variant->id],
                [
                    'product_id' => $variant->product_id,
                    'quantity' => $qty,
                ]
            );
            $keptVariantIds[] = $variant->id;
        }

        if (empty($keptVariantIds)) {
            $cart->items()->delete();
        } else {
            $cart->items()->whereNotIn('product_variant_id', $keptVariantIds)->delete();
        }

        return response()->json(['ok' => true]);
    }

    public function applyQuickCoupon(Request $request): JsonResponse
    {
        $request->validate([
            'code' => 'required|string|max:50',
            'subtotal' => 'required|numeric|min:0',
        ]);

        $code = strtoupper(trim($request->input('code')));
        $coupon = Coupon::where('code', $code)->first();

        if (! $coupon) {
            return response()->json(['message' => 'Invalid coupon code.'], 422);
        }

        $subtotal = (float) $request->input('subtotal');
        if ($error = $coupon->isValidForAmount($subtotal, Auth::user())) {
            return response()->json(['message' => $error], 422);
        }

        return response()->json([
            'code' => $coupon->code,
            'type' => $coupon->type,
            'value' => (float) $coupon->value,
            'discount' => $coupon->calculateDiscount($subtotal),
            'message' => "Coupon {$coupon->code} applied!",
        ]);
    }

    public function createQuickRazorpayOrder(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        if ($user->needsMembershipToOrder()) {
            return response()->json(['message' => 'Membership plan is required before placing orders.'], 403);
        }
        if (! $user->canPlaceOrder()) {
            return response()->json(['message' => 'Retailer KYC approval is required before placing orders.'], 403);
        }

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.variant_id' => 'required|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|integer|min:1',
            'coupon_code' => 'nullable|string|max:50',
            'points_to_use' => 'nullable|integer|min:0',
        ]);

        try {
            $summary = $this->resolveQuickOrderItems(
                $validated['items'],
                $user,
                $validated['coupon_code'] ?? null,
                false,
                (int) ($validated['points_to_use'] ?? 0)
            );
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($summary['payable_total'] <= 0) {
            return response()->json(['free' => true, 'payable' => 0]);
        }

        $amountInPaise = (int) round($summary['payable_total'] * 100);
        $key = config('services.razorpay.key');
        $secret = config('services.razorpay.secret');

        $response = Http::withBasicAuth($key, $secret)
            ->post('https://api.razorpay.com/v1/orders', [
                'amount' => $amountInPaise,
                'currency' => 'INR',
                'receipt' => 'qord_'.Str::random(12),
            ]);

        if ($response->failed()) {
            return response()->json([
                'message' => $response->json('error.description') ?? 'Unable to initiate Razorpay payment.',
            ], 502);
        }

        return response()->json([
            'order_id' => $response->json('id'),
            'amount' => $response->json('amount'),
            'currency' => $response->json('currency', 'INR'),
            'key' => $key,
        ]);
    }

    public function storeQuickOrder(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = Auth::user()->load(['retailerProfile', 'addresses']);

        if ($user->needsMembershipToOrder()) {
            return back()->with('error', 'Membership plan is required before placing orders.');
        }

        if (! $user->canPlaceOrder()) {
            return back()->with('error', 'Retailer KYC approval is required before placing orders.');
        }

        $validated = $request->validate([
            'address_id' => 'nullable|integer|exists:addresses,id',
            'items' => 'required|array|min:1',
            'items.*.variant_id' => 'required|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|integer|min:1',
            'payment_method' => 'nullable|in:COD,ONLINE',
            'coupon_code' => 'nullable|string|max:50',
            'points_to_use' => 'nullable|integer|min:0',
            'razorpay_order_id' => 'nullable|string',
            'razorpay_payment_id' => 'nullable|string',
            'razorpay_signature' => 'nullable|string',
            'notes' => 'nullable|string|max:500',
        ]);

        $paymentMethod = $validated['payment_method'] ?? PaymentMethod::COD->value;

        try {
            $order = DB::transaction(function () use ($user, $validated, $paymentMethod, $request) {
                $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

                $summary = $this->resolveQuickOrderItems(
                    $validated['items'],
                    $lockedUser,
                    $validated['coupon_code'] ?? null,
                    true,
                    (int) ($validated['points_to_use'] ?? 0)
                );

                $isOnline = $paymentMethod === PaymentMethod::ONLINE->value && $summary['payable_total'] > 0;

                if ($isOnline) {
                    $expectedSignature = hash_hmac(
                        'sha256',
                        $request->input('razorpay_order_id').'|'.$request->input('razorpay_payment_id'),
                        config('services.razorpay.secret')
                    );

                    if (
                        ! $request->filled('razorpay_order_id') ||
                        ! $request->filled('razorpay_payment_id') ||
                        ! hash_equals($expectedSignature, (string) $request->input('razorpay_signature'))
                    ) {
                        throw new \RuntimeException('Payment verification failed. Please try again.');
                    }
                }

                $isPaid = $isOnline || $summary['payable_total'] <= 0;

                $address = ! empty($validated['address_id'])
                    ? Address::where('user_id', $user->id)->find($validated['address_id'])
                    : null;

                if (! $address) {
                    $address = $user->addresses->sortByDesc('is_default')->first();
                }

                $addressSnapshot = $address ? $address->toArray() : [
                    'label' => 'Shop',
                    'line1' => $user->retailerProfile?->shop_address ?? ($user->retailerProfile?->shop_name ?? $user->name),
                    'line2' => null,
                    'city' => '',
                    'state' => '',
                    'pincode' => '',
                    'phone' => $user->phone ?? '',
                ];

                $order = Order::create([
                    'user_id' => $user->id,
                    'address_id' => $address?->id,
                    'total_amount' => $summary['payable_total'],
                    'subtotal' => $summary['subtotal'],
                    'discount' => $summary['total_discount'],
                    'coupon_code' => $summary['coupon']?->code,
                    'coupon_discount' => $summary['coupon_discount'],
                    'offer_id' => $summary['offer']?->id,
                    'offer_title' => $summary['offer']?->title,
                    'offer_discount' => $summary['offer_discount'],
                    'points_used' => $summary['points_used'],
                    'delivery_fee' => $summary['delivery_fee'],
                    'order_number' => 'TMP-'.Str::uuid(),
                    'address' => $addressSnapshot,
                    'status' => OrderStatus::PENDING,
                    'payment_status' => $isPaid ? PaymentStatus::PAID : PaymentStatus::PENDING,
                    'payment_method' => $isOnline ? PaymentMethod::ONLINE : PaymentMethod::COD,
                    'notes' => ! empty($validated['notes']) ? trim($validated['notes']) : null,
                ]);

                $orderNumber = 'ORD'.str_pad((string) $order->id, 8, '0', STR_PAD_LEFT);
                $order->update(['order_number' => $orderNumber]);

                Payment::create([
                    'order_id' => $order->id,
                    'user_id' => $user->id,
                    'gateway' => $isOnline ? 'razorpay' : 'cod',
                    'method' => $isOnline ? PaymentMethod::ONLINE : PaymentMethod::COD,
                    'status' => $isPaid ? PaymentStatus::PAID : PaymentStatus::PENDING,
                    'amount' => $summary['payable_total'],
                    'currency' => 'INR',
                    'gateway_order_id' => $isOnline ? $request->input('razorpay_order_id') : null,
                    'gateway_payment_id' => $isOnline ? $request->input('razorpay_payment_id') : null,
                    'gateway_signature' => $isOnline ? $request->input('razorpay_signature') : null,
                    'paid_at' => $isPaid ? now() : null,
                ]);

                if ($summary['coupon']) {
                    $summary['coupon']->increment('used_count');
                }

                if ($summary['points_used'] > 0) {
                    $lockedUser->decrement('loyalty_points', $summary['points_used']);

                    LoyaltyTransaction::create([
                        'user_id' => $lockedUser->id,
                        'type' => 'ORDER_REDEEM',
                        'points' => -$summary['points_used'],
                        'amount' => $summary['points_discount'],
                        'description' => "Redeemed on Order #{$orderNumber}",
                        'order_id' => $order->id,
                    ]);
                }

                foreach ($summary['line_items'] as $item) {
                    $variant = $item['variant'];
                    OrderItem::create([
                        'order_id' => $order->id,
                        'product_id' => $variant->product_id,
                        'variant_id' => $variant->id,
                        'product_name' => $variant->product?->name ?? 'Product',
                        'variant_name' => $variant->unit_size ?: $variant->variant_name,
                        'quantity' => $item['quantity'],
                        'price' => $item['price'],
                        'total' => $item['total'],
                    ]);

                    $variant->decrement('stock', $item['quantity']);
                }

                return $order;
            });
        } catch (\RuntimeException $e) {
            return back()->withErrors(['items' => $e->getMessage()])->withInput();
        }

        Cart::clearFor($user);

        User::notifyAdmins(new NewOrderReceivedNotification($order, $user), 'orders');

        return redirect()->route('retailer.orders')
            ->with('success', "Quick order #{$order->order_number} placed successfully!");
    }

    public function previewQuickOffer(Request $request): JsonResponse
    {
        $items = $request->input('items', []);
        if (! is_array($items) || empty($items)) {
            return response()->json(['offer' => null]);
        }

        $user = Auth::user();
        $variantIds = collect($items)->pluck('variant_id')->filter()->map(fn ($id) => (int) $id)->unique();
        $variants = ProductVariant::whereIn('id', $variantIds)->get()->keyBy('id');

        $offerCart = [];
        foreach ($items as $entry) {
            $variant = $variants->get((int) ($entry['variant_id'] ?? 0));
            $qty = max(0, (int) ($entry['quantity'] ?? 0));
            if (! $variant || $qty <= 0) {
                continue;
            }
            $unitPrice = (float) ($variant->bulk_price ?? $variant->retail_price ?? 0);
            $offerCart[] = [
                'id' => $variant->id,
                'price' => $unitPrice,
                'quantity' => $qty,
            ];
        }

        $best = Offer::bestApplicableOffer($offerCart, $user);

        return response()->json([
            'offer' => $best ? [
                'id' => $best['offer']->id,
                'title' => $best['offer']->title,
                'badge_text' => $best['offer']->badge_text,
                'discount' => $best['discount'],
            ] : null,
        ]);
    }

    private function resolveQuickOrderItems(array $rawItems, User $user, ?string $couponCode, bool $lockForUpdate, int $requestedPoints = 0): array
    {
        $mergedItems = collect($rawItems)
            ->groupBy('variant_id')
            ->map(fn ($group, $variantId) => [
                'variant_id' => (int) $variantId,
                'quantity' => (int) $group->sum('quantity'),
            ])
            ->values();

        $variantQuery = ProductVariant::with('product')->whereIn('id', $mergedItems->pluck('variant_id'));
        if ($lockForUpdate) {
            $variantQuery->lockForUpdate();
        }
        $variants = $variantQuery->get()->keyBy('id');

        $lineItems = [];
        $subtotal = 0.0;

        foreach ($mergedItems as $entry) {
            $variant = $variants->get($entry['variant_id']);
            if (! $variant || ! $variant->is_active) {
                throw new \RuntimeException('One or more selected products are unavailable.');
            }
            if ($variant->stock < $entry['quantity']) {
                $label = ($variant->product?->name ?? 'Product').($variant->unit_size ? " ({$variant->unit_size})" : '');
                throw new \RuntimeException("Insufficient stock for {$label}. Available: {$variant->stock}.");
            }

            $unitPrice = $variant->bulk_price !== null ? (float) $variant->bulk_price : (float) $variant->retail_price;
            $lineTotal = round($unitPrice * $entry['quantity'], 2);
            $subtotal += $lineTotal;

            $lineItems[] = [
                'variant' => $variant,
                'quantity' => $entry['quantity'],
                'price' => $unitPrice,
                'total' => $lineTotal,
            ];
        }

        $subtotal = round($subtotal, 2);
        $coupon = null;
        $couponDiscount = 0.0;

        if ($couponCode && trim($couponCode) !== '') {
            $couponQuery = Coupon::where('code', strtoupper(trim($couponCode)));
            if ($lockForUpdate) {
                $couponQuery->lockForUpdate();
            }
            $coupon = $couponQuery->first();

            if (! $coupon) {
                throw new \RuntimeException('Invalid coupon code.');
            }
            if ($error = $coupon->isValidForAmount($subtotal, $user)) {
                throw new \RuntimeException($error);
            }
            $couponDiscount = $coupon->calculateDiscount($subtotal);
        }

        $offerCart = collect($lineItems)->map(fn ($line) => [
            'id' => $line['variant']->id,
            'price' => $line['price'],
            'quantity' => $line['quantity'],
        ])->all();
        $bestOffer = Offer::bestApplicableOffer($offerCart, $user);
        $offer = $bestOffer['offer'] ?? null;
        $offerDiscount = (float) ($bestOffer['discount'] ?? 0.0);

        $deliveryFee = Setting::calculateDeliveryFee($subtotal);
        $afterDiscounts = max(0, round($subtotal + $deliveryFee - $offerDiscount - $couponDiscount, 2));

        $loyaltyConfig = Setting::getLoyaltyConfig();
        $pointsPerRupee = max(1, (int) ($loyaltyConfig['points_per_rupee'] ?? 100));
        $maxPointsForOrder = (int) floor($afterDiscounts * $pointsPerRupee);
        $maxUsablePoints = min((int) $user->loyalty_points, $maxPointsForOrder);
        $pointsUsed = max(0, min($requestedPoints, $maxUsablePoints));
        $pointsDiscount = round($pointsUsed / $pointsPerRupee, 2);

        $totalDiscount = round($offerDiscount + $couponDiscount + $pointsDiscount, 2);
        $payableTotal = max(0, round($afterDiscounts - $pointsDiscount, 2));

        return [
            'line_items' => $lineItems,
            'subtotal' => $subtotal,
            'delivery_fee' => $deliveryFee,
            'offer' => $offer,
            'offer_discount' => $offerDiscount,
            'coupon' => $coupon,
            'coupon_discount' => $couponDiscount,
            'points_used' => $pointsUsed,
            'points_discount' => $pointsDiscount,
            'total_discount' => $totalDiscount,
            'payable_total' => $payableTotal,
        ];
    }

    public function orders(): Response
    {
        $orders = Order::where('user_id', Auth::id())
            ->with('items')
            ->latest()
            ->get();

        return Inertia::render('Retailer/Orders', [
            'orders' => $orders,
        ]);
    }

    public function addresses(): Response
    {
        $addresses = Address::where('user_id', Auth::id())
            ->orderByDesc('is_default')
            ->latest()
            ->get();

        return Inertia::render('Retailer/Addresses', [
            'addresses' => $addresses,
        ]);
    }

    public function wishlist(): Response
    {
        $wishlists = Auth::user()->wishlists()
            ->with([
                'product' => fn ($q) => $q->where('status', 'active')->with([
                    'category',
                    'variants' => fn ($vq) => $vq->where('status', 'active')->orderBy('retail_price'),
                ]),
                'variant' => fn ($q) => $q->where('status', 'active'),
            ])
            ->latest()
            ->get()
            ->filter(fn ($w) => $w->product !== null && ($w->product_variant_id === null || $w->variant !== null))
            ->values();

        return Inertia::render('Retailer/Wishlist', [
            'wishlists' => $wishlists,
        ]);
    }

    public function profile(): Response
    {
        return Inertia::render('Retailer/Profile', [
            'user' => Auth::user(),
        ]);
    }

    public function kyc(): Response
    {
        return Inertia::render('Retailer/Kyc', [
            'user' => Auth::user()->load('addresses'),
        ]);
    }
}
