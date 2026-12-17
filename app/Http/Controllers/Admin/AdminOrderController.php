<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Enums\RefundDestination;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Models\Invoice;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\OrderUpdatedNotification;
use App\Services\LifetimeShoppingService;
use App\Services\OrderCancellationRefundService;
use App\Services\PayLaterService;
use App\Services\PaymentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public function __construct(
        private PayLaterService $payLater,
        private PaymentService $paymentService,
        private LifetimeShoppingService $lifetimeShopping,
        private OrderCancellationRefundService $cancellationRefund,
    ) {}

    public function index(Request $request): Response
    {
        $status = $request->query('status');
        $search = $request->query('search');

        $orders = Order::with(['user', 'invoice'])
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, function ($q) use ($search) {
                $q->where('order_number', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            })
            ->latest()
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Admin/Orders/Index', [
            'orders' => $orders,
            'statuses' => OrderStatus::cases(),
            'filters' => [
                'status' => $status,
                'search' => $search,
            ],
        ]);
    }

    public function create(): Response
    {
        $retailers = User::query()
            ->where('role', UserRole::RETAILER)
            ->where('is_active', true)
            ->with(['retailerProfile', 'addresses' => fn ($q) => $q->orderByDesc('is_default')])
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'shop_name' => $u->retailerProfile?->shop_name,
                'shop_address' => $u->retailerProfile?->shop_address,
                'kyc_status' => $u->retailerProfile?->status,
                'addresses' => $u->addresses->map(fn (Address $a) => [
                    'id' => $a->id,
                    'label' => $a->label,
                    'line1' => $a->line1,
                    'line2' => $a->line2,
                    'city' => $a->city,
                    'state' => $a->state,
                    'pincode' => $a->pincode,
                    'phone' => $a->phone,
                    'is_default' => (bool) $a->is_default,
                ])->values(),
            ]);

        $products = Product::posCatalog();

        return Inertia::render('Admin/Orders/Create', [
            'retailers' => $retailers,
            'products' => $products,
            'statuses' => OrderStatus::cases(),
            'paymentStatuses' => [PaymentStatus::PENDING->value, PaymentStatus::PAID->value],
            'paymentMethods' => [PaymentMethod::COD->value, PaymentMethod::ONLINE->value],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'address_id' => 'nullable|integer|exists:addresses,id',
            'items' => 'required|array|min:1',
            'items.*.variant_id' => 'required|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|integer|min:1',
            'delivery_fee' => 'nullable|numeric|min:0',
            'discount' => 'nullable|numeric|min:0',
            'status' => ['nullable', Rule::enum(OrderStatus::class)],
            'payment_status' => ['nullable', Rule::in([PaymentStatus::PENDING->value, PaymentStatus::PAID->value])],
            'payment_method' => ['nullable', Rule::in([PaymentMethod::COD->value, PaymentMethod::ONLINE->value, PaymentMethod::PAY_LATER->value])],
            'admin_notes' => 'nullable|string|max:1000',
            'quick_bill' => 'nullable|boolean',
        ]);

        $retailer = User::with(['retailerProfile', 'addresses'])->findOrFail($validated['user_id']);
        if ($retailer->role !== UserRole::RETAILER) {
            return back()->withErrors(['user_id' => 'Please select a valid retailer account.']);
        }

        $mergedItems = collect($validated['items'])
            ->groupBy('variant_id')
            ->map(fn ($group, $variantId) => [
                'variant_id' => (int) $variantId,
                'quantity' => (int) $group->sum('quantity'),
            ])
            ->values();

        try {
            $order = DB::transaction(function () use ($retailer, $validated, $mergedItems) {
                $variants = ProductVariant::with('product')
                    ->whereIn('id', $mergedItems->pluck('variant_id'))
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                $lineItems = [];
                $subtotal = 0.0;

                foreach ($mergedItems as $entry) {
                    $variant = $variants->get($entry['variant_id']);
                    if (! $variant || ! $variant->is_active) {
                        throw new \RuntimeException('One or more selected product variants are unavailable.');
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
                $deliveryFee = isset($validated['delivery_fee']) ? (float) $validated['delivery_fee'] : 0.0;
                $discount = isset($validated['discount']) ? (float) $validated['discount'] : 0.0;
                $totalAmount = max(0, round($subtotal - $discount + $deliveryFee, 2));

                $address = ! empty($validated['address_id'])
                    ? Address::where('user_id', $retailer->id)->find($validated['address_id'])
                    : null;

                if (! $address) {
                    $address = $retailer->addresses->sortByDesc('is_default')->first();
                }

                $addressSnapshot = $address ? $address->toArray() : [
                    'label' => 'Shop',
                    'line1' => $retailer->retailerProfile?->shop_address ?? ($retailer->retailerProfile?->shop_name ?? $retailer->name),
                    'line2' => null,
                    'city' => '',
                    'state' => '',
                    'pincode' => '',
                    'phone' => $retailer->phone ?? '',
                ];

                $status = OrderStatus::tryFrom($validated['status'] ?? OrderStatus::CONFIRMED->value) ?? OrderStatus::CONFIRMED;
                $paymentStatus = PaymentStatus::tryFrom($validated['payment_status'] ?? PaymentStatus::PENDING->value) ?? PaymentStatus::PENDING;
                $paymentMethod = PaymentMethod::tryFrom($validated['payment_method'] ?? PaymentMethod::COD->value) ?? PaymentMethod::COD;
                $isPaid = $paymentStatus === PaymentStatus::PAID;

                $order = Order::create([
                    'user_id' => $retailer->id,
                    'address_id' => $address?->id,
                    'total_amount' => $totalAmount,
                    'paid_amount' => 0,
                    'subtotal' => $subtotal,
                    'discount' => $discount,
                    'delivery_fee' => $deliveryFee,
                    'order_number' => 'TMP-'.Str::uuid(),
                    'address' => $addressSnapshot,
                    'status' => $status,
                    'payment_status' => ($isPaid && $paymentMethod !== PaymentMethod::PAY_LATER) ? PaymentStatus::PAID : PaymentStatus::PENDING,
                    'payment_method' => $paymentMethod,
                    'confirmed_at' => in_array($status, [OrderStatus::CONFIRMED, OrderStatus::PROCESSING, OrderStatus::SHIPPED, OrderStatus::DELIVERED], true) ? now() : null,
                    'delivered_at' => $status === OrderStatus::DELIVERED ? now() : null,
                    'admin_notes' => ! empty($validated['admin_notes']) ? Str::ucfirst(trim($validated['admin_notes'])) : null,
                ]);

                $orderNumber = 'ORD'.str_pad((string) $order->id, 8, '0', STR_PAD_LEFT);
                $order->update(['order_number' => $orderNumber]);

                foreach ($lineItems as $item) {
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

                if ($paymentMethod === PaymentMethod::PAY_LATER) {
                    $this->payLater->placePayLaterOrder($order, auth()->id());
                } elseif ($isPaid && $totalAmount > 0) {
                    $payment = Payment::create([
                        'order_id' => $order->id,
                        'user_id' => $retailer->id,
                        'payment_scope' => PaymentScope::ORDER,
                        'recorded_by' => auth()->id(),
                        'gateway' => 'offline',
                        'method' => $paymentMethod === PaymentMethod::ONLINE ? PaymentMethod::UPI : PaymentMethod::CASH,
                        'status' => PaymentStatus::PAID,
                        'amount' => $totalAmount,
                        'currency' => 'INR',
                        'idempotency_key' => "admin_order:{$order->id}:initial_payment",
                        'notes' => "Recorded during admin order #{$orderNumber}",
                        'paid_at' => now(),
                    ]);
                    $payment->update(['receipt_number' => $this->paymentService->generateReceiptNumber($payment)]);
                    $order->update(['paid_amount' => $totalAmount, 'payment_status' => PaymentStatus::PAID]);
                }

                if ($status === OrderStatus::DELIVERED) {
                    $this->lifetimeShopping->syncForUser($retailer, $order->fresh());
                }

                return $order->fresh();
            });
        } catch (\RuntimeException $e) {
            return back()->withErrors(['items' => $e->getMessage()])->withInput();
        }

        if ($request->boolean('quick_bill')) {
            Invoice::generateFromOrder($order);
            $retailer->notifySafely(new OrderUpdatedNotification($order->fresh('invoice'), 'created'));

            return redirect()->route('admin.orders.invoice', $order->id)
                ->with('success', "Quick bill #{$order->order_number} generated.");
        }

        $retailer->notifySafely(new OrderUpdatedNotification($order, 'created'));

        return redirect()->route('admin.orders.show', $order->id)
            ->with('success', "Order #{$order->order_number} created successfully.");
    }

    public function show(Order $order): Response
    {
        $order->load(['items.variant.product', 'address', 'user', 'payments', 'refunds', 'invoice']);

        return Inertia::render('Admin/Orders/Show', [
            'order' => $order,
            'statuses' => OrderStatus::cases(),
            'paymentStatuses' => PaymentStatus::cases(),
            'cancellationPreview' => $this->cancellationRefund->buildCancellationPreview($order),
            'payLaterSummary' => ($order->user && $order->payment_method === PaymentMethod::PAY_LATER)
                ? $this->payLater->getSummary($order->user)
                : null,
        ]);
    }

    public function cancel(Request $request, Order $order): RedirectResponse
    {
        $validated = $request->validate([
            'refund_destination' => 'nullable|string|max:50',
            'cancellation_reason' => 'nullable|string|max:500',
        ]);

        try {
            $result = $this->cancellationRefund->cancelOrderAndProcessRefund(
                order: $order,
                refundDestination: $validated['refund_destination'] ?? null,
                cancellationReason: $validated['cancellation_reason'] ?? null,
                actorId: (int) auth()->id(),
                ipAddress: $request->ip(),
            );
        } catch (\InvalidArgumentException|\RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        if ($result['already_cancelled']) {
            return back()->with('info', 'Order is already cancelled.');
        }

        return back()->with('success', 'Order cancelled and refund processed successfully.');
    }

    public function update(Request $request, Order $order): RedirectResponse
    {
        if (in_array($order->status, [OrderStatus::SHIPPED, OrderStatus::DELIVERED, OrderStatus::CANCELLED], true)) {
            return back()->with('error', 'Shipped, delivered, or cancelled orders cannot be edited.');
        }

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.id' => 'required|integer|exists:order_items,id',
            'items.*.quantity' => 'required|integer|min:1',
            'admin_notes' => 'nullable|string|max:1000',
        ]);

        try {
            DB::transaction(function () use ($order, $validated) {
                $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
                $existingItems = $lockedOrder->items()->with('variant')->get()->keyBy('id');
                $submittedIds = collect($validated['items'])->pluck('id')->all();

                // Restore stock for removed items
                foreach ($existingItems->whereNotIn('id', $submittedIds) as $removedItem) {
                    $removedItem->variant?->increment('stock', $removedItem->quantity);
                }
                $lockedOrder->items()->whereNotIn('id', $submittedIds)->delete();

                // Adjust stock for updated quantities
                foreach ($validated['items'] as $itemData) {
                    $item = $existingItems->get($itemData['id']);
                    if ($item) {
                        $qty = (int) $itemData['quantity'];
                        $diff = $qty - $item->quantity;

                        if ($diff > 0 && $item->variant) {
                            $item->variant->decrement('stock', min($diff, $item->variant->stock));
                        } elseif ($diff < 0 && $item->variant) {
                            $item->variant->increment('stock', abs($diff));
                        }

                        $item->update([
                            'quantity' => $qty,
                            'total' => $item->price * $qty,
                        ]);
                    }
                }

                $previousTotal = (float) $lockedOrder->total_amount;
                $subtotal = (float) $lockedOrder->items()->sum('total');
                $totalAmount = max(0, $subtotal - (float) $lockedOrder->discount + (float) $lockedOrder->delivery_fee);

                $adminNotes = array_key_exists('admin_notes', $validated)
                    ? (filled($validated['admin_notes']) ? Str::ucfirst(trim($validated['admin_notes'])) : null)
                    : $lockedOrder->admin_notes;

                $lockedOrder->update([
                    'subtotal' => $subtotal,
                    'total_amount' => $totalAmount,
                    'admin_notes' => $adminNotes,
                ]);

                if ($lockedOrder->payment_method === PaymentMethod::PAY_LATER) {
                    $this->payLater->adjustPayLaterOrder($lockedOrder->fresh(), $previousTotal, $totalAmount, auth()->id());
                }

                // Update pending loyalty earn calculation if order total changed before delivery
                $pendingEarn = LoyaltyTransaction::where('order_id', $lockedOrder->id)
                    ->where('type', 'ORDER_EARN_PENDING')
                    ->lockForUpdate()
                    ->first();
                if ($pendingEarn && $lockedOrder->status !== OrderStatus::DELIVERED) {
                    $loyaltyConfig = Setting::getLoyaltyConfig();
                    $ptsPer100 = (int) ($loyaltyConfig['points_per_100_rupees'] ?? 0);
                    $newEarnPoints = ($loyaltyConfig['earn_points_on_order'] ?? false) && $ptsPer100 > 0 && $totalAmount >= 100
                        ? intdiv((int) floor($totalAmount), 100) * $ptsPer100
                        : 0;
                    if ($newEarnPoints > 0) {
                        $pendingEarn->update(['points' => $newEarnPoints, 'amount' => $totalAmount]);
                    } else {
                        $pendingEarn->delete();
                    }
                }

                // Update pending loyalty earn calculation if order total changed before delivery
                $pendingEarn = LoyaltyTransaction::where('order_id', $lockedOrder->id)
                    ->where('type', 'ORDER_EARN_PENDING')
                    ->lockForUpdate()
                    ->first();
                if ($pendingEarn && $lockedOrder->status !== OrderStatus::DELIVERED) {
                    $loyaltyConfig = \App\Models\Setting::getLoyaltyConfig();
                    $ptsPer100 = (int) ($loyaltyConfig['points_per_100_rupees'] ?? 0);
                    $newEarnPoints = ($loyaltyConfig['earn_points_on_order'] ?? false) && $ptsPer100 > 0 && $totalAmount >= 100
                        ? intdiv((int) floor($totalAmount), 100) * $ptsPer100
                        : 0;
                    if ($newEarnPoints > 0) {
                        $pendingEarn->update(['points' => $newEarnPoints, 'amount' => $totalAmount]);
                    } else {
                        $pendingEarn->delete();
                    }
                }
            });
        } catch (\RuntimeException $e) {
            return back()->with('error', $e->getMessage());
        }

        $order->user?->notifySafely(new OrderUpdatedNotification($order->fresh(), 'edited'));

        return back()->with('success', 'Order updated successfully.');
    }

    public function updateStatus(Request $request, Order $order): RedirectResponse
    {
        $request->validate([
            'status' => ['required', Rule::enum(OrderStatus::class)],
        ]);

        $newStatus = OrderStatus::from($request->input('status'));
        $previousStatus = $order->status;

        if ($previousStatus === OrderStatus::CANCELLED && $newStatus !== OrderStatus::CANCELLED) {
            return back()->with('error', 'Cancelled orders cannot be moved back to an active status.');
        }

        if ($previousStatus === OrderStatus::DELIVERED && ! in_array($newStatus, [OrderStatus::DELIVERED, OrderStatus::CANCELLED], true)) {
            return back()->with('error', 'Delivered orders cannot change fulfillment status.');
        }

        if ($newStatus === OrderStatus::CANCELLED) {
            $preview = $this->cancellationRefund->buildCancellationPreview($order);
            $destination = $request->input('refund_destination');
            if (! $destination && $preview['refundable_amount'] > 0) {
                $destination = RefundDestination::NONE->value;
            }

            try {
                $this->cancellationRefund->cancelOrderAndProcessRefund(
                    order: $order,
                    refundDestination: $destination,
                    cancellationReason: $request->input('cancellation_reason'),
                    actorId: (int) auth()->id(),
                    ipAddress: $request->ip(),
                );
            } catch (\InvalidArgumentException|\RuntimeException $e) {
                return back()->with('error', $e->getMessage());
            }

            return back()->with('success', 'Order status updated successfully.');
        }

        $actualPreviousStatus = null;

        DB::transaction(function () use ($order, $newStatus, &$actualPreviousStatus) {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();
            $lockedPrevious = $lockedOrder->status;
            $actualPreviousStatus = $lockedPrevious;

            if ($lockedPrevious === OrderStatus::CANCELLED || ($lockedPrevious === OrderStatus::DELIVERED && $newStatus !== OrderStatus::DELIVERED)) {
                return;
            }

            $data = ['status' => $newStatus];
            match ($newStatus) {
                OrderStatus::CONFIRMED => $data['confirmed_at'] = $lockedOrder->confirmed_at ?? now(),
                OrderStatus::SHIPPED => $data['shipped_at'] = $lockedOrder->shipped_at ?? now(),
                OrderStatus::DELIVERED => $data['delivered_at'] = $lockedOrder->delivered_at ?? now(),
                default => null,
            };

            if ($lockedPrevious !== OrderStatus::DELIVERED && $newStatus === OrderStatus::DELIVERED) {
                $alreadyEarned = LoyaltyTransaction::where('order_id', $lockedOrder->id)
                    ->where('type', 'ORDER_EARN')
                    ->exists();

                $pendingEarned = LoyaltyTransaction::where('order_id', $lockedOrder->id)
                    ->where('type', 'ORDER_EARN_PENDING')
                    ->lockForUpdate()
                    ->get();

                $totalPendingPoints = (int) $pendingEarned->sum('points');
                if (! $alreadyEarned && $totalPendingPoints > 0 && $lockedOrder->user_id) {
                    $lockedUser = User::where('id', $lockedOrder->user_id)->lockForUpdate()->first();
                    if ($lockedUser) {
                        $lockedUser->increment('loyalty_points', $totalPendingPoints);
                        foreach ($pendingEarned as $tx) {
                            $tx->update([
                                'type' => 'ORDER_EARN',
                                'description' => "Earned on Order #{$lockedOrder->order_number}",
                            ]);
                        }
                    }
                }
            }

            $lockedOrder->update($data);

            if ($lockedOrder->user_id && ($newStatus === OrderStatus::DELIVERED || $lockedPrevious === OrderStatus::DELIVERED)) {
                $lockedUser = User::where('id', $lockedOrder->user_id)->lockForUpdate()->first();
                if ($lockedUser) {
                    $this->lifetimeShopping->syncForUser($lockedUser, $lockedOrder);
                }
            }
        });

        if ($actualPreviousStatus !== $newStatus) {
            $order->user?->notifySafely(
                new OrderUpdatedNotification($order->fresh(), 'status_changed', $actualPreviousStatus?->value)
            );
        }

        return back()->with('success', 'Order status updated successfully.');
    }

    public function updatePaymentStatus(Request $request, Order $order): RedirectResponse
    {
        if ($order->payment_method === PaymentMethod::PAY_LATER) {
            return back()->with('error', 'Pay Later order payment status is derived from Pay Later repayments. Please record a repayment in Pay Later Management.');
        }

        $request->validate([
            'payment_status' => ['required', Rule::enum(PaymentStatus::class)],
            'refunded_amount' => 'nullable|numeric|min:0',
        ]);

        $newPaymentStatus = $request->input('payment_status');

        if (
            $order->payment_method === PaymentMethod::COD
            && $newPaymentStatus === PaymentStatus::PAID->value
            && ! $request->filled('refunded_amount')
        ) {
            $this->paymentService->recordOrderCodCollection($order, (int) auth()->id());
            $order->user?->notifySafely(new OrderUpdatedNotification($order->fresh(), 'payment_status_changed'));

            return back()->with('success', 'COD payment collected and recorded.');
        }

        $updatePayload = ['payment_status' => $newPaymentStatus];
        if ($newPaymentStatus === PaymentStatus::PAID->value) {
            $updatePayload['paid_amount'] = $order->total_amount;
        } elseif ($newPaymentStatus === PaymentStatus::PENDING->value) {
            $updatePayload['paid_amount'] = 0;
        }
        if ($request->filled('refunded_amount')) {
            $updatePayload['refunded_amount'] = min((float) $order->subtotal, (float) $request->input('refunded_amount'));
        }
        $order->update($updatePayload);

        if ($latestPayment = $order->latestPayment) {
            $latestPayment->update([
                'status' => $newPaymentStatus,
                'paid_at' => $newPaymentStatus === PaymentStatus::PAID->value ? ($latestPayment->paid_at ?? now()) : $latestPayment->paid_at,
            ]);
        }

        if ($order->user) {
            app(LifetimeShoppingService::class)->syncForUser($order->user, $order);
        }

        $order->user?->notifySafely(new OrderUpdatedNotification($order->fresh(), 'payment_status_changed'));

        return back()->with('success', 'Payment status updated successfully.');
    }

    public function generateInvoice(Order $order): RedirectResponse
    {
        $isRegenerate = $order->invoice()->exists();
        $invoice = Invoice::generateFromOrder($order);

        $order->user?->notifySafely(new OrderUpdatedNotification($order->fresh('invoice'), 'invoice_generated'));

        $message = $isRegenerate
            ? "Invoice {$invoice->invoice_number} regenerated successfully."
            : "Invoice {$invoice->invoice_number} generated successfully.";

        return back()->with('success', $message);
    }

    public function invoice(Order $order): Response
    {
        $order->load('invoice');
        abort_unless($order->invoice, 404);

        return Inertia::render('Invoices/Show', [
            'invoice' => $order->invoice,
        ]);
    }
}
