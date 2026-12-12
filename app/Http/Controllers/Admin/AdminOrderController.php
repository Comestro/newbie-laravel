<?php

namespace App\Http\Controllers\Admin;

use App\Enums\LedgerEntryType;
use App\Enums\LedgerSourceType;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateOrderStatusRequest;
use App\Models\Address;
use App\Models\Invoice;
use App\Models\LedgerEntry;
use App\Models\LoyaltyTransaction;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\RetailerProfile;
use App\Models\User;
use App\Notifications\OrderUpdatedNotification;
use App\Services\LifetimeShoppingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Order::class);

        $status = $request->query('status');
        $tab = (string) $request->query('tab', '');
        $search = trim((string) $request->query('search', ''));

        if ($tab === '' && $status !== null && $status !== '') {
            $tab = match (strtoupper((string) $status)) {
                OrderStatus::PENDING->value => 'pending',
                OrderStatus::CONFIRMED->value, OrderStatus::PROCESSING->value, OrderStatus::SHIPPED->value => 'dispatched',
                OrderStatus::DELIVERED->value => 'delivered',
                OrderStatus::CANCELLED->value => 'cancelled',
                default => 'all',
            };
        } elseif ($tab === '') {
            $tab = 'all';
        }

        $orders = Order::query()
            ->with(['user', 'retailerProfile', 'invoice', 'items'])
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when(! $status && $tab === 'pending', fn ($q) => $q->where('status', OrderStatus::PENDING->value))
            ->when(! $status && $tab === 'dispatched', fn ($q) => $q->whereIn('status', [
                OrderStatus::CONFIRMED->value,
                OrderStatus::PROCESSING->value,
                OrderStatus::SHIPPED->value,
            ]))
            ->when(! $status && $tab === 'delivered', fn ($q) => $q->where('status', OrderStatus::DELIVERED->value))
            ->when(! $status && $tab === 'cancelled', fn ($q) => $q->where('status', OrderStatus::CANCELLED->value))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('order_number', 'like', "%{$search}%")
                        ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%"))
                        ->orWhereHas('retailerProfile', fn ($rp) => $rp->where('shop_name', 'like', "%{$search}%"));
                });
            })
            ->latest()
            ->paginate(15)
            ->withQueryString();

        $counts = Order::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $tabCounts = [
            'all' => (int) $counts->sum(),
            'pending' => (int) ($counts[OrderStatus::PENDING->value] ?? 0),
            'dispatched' => (int) (($counts[OrderStatus::CONFIRMED->value] ?? 0)
                + ($counts[OrderStatus::PROCESSING->value] ?? 0)
                + ($counts[OrderStatus::SHIPPED->value] ?? 0)),
            'delivered' => (int) ($counts[OrderStatus::DELIVERED->value] ?? 0),
            'cancelled' => (int) ($counts[OrderStatus::CANCELLED->value] ?? 0),
        ];

        return Inertia::render('Admin/Orders/Index', [
            'orders' => $orders,
            'statuses' => OrderStatus::cases(),
            'tabCounts' => $tabCounts,
            'filters' => [
                'status' => $status,
                'tab' => $tab,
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
            'payment_method' => ['nullable', Rule::in([PaymentMethod::COD->value, PaymentMethod::ONLINE->value])],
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
                    'subtotal' => $subtotal,
                    'discount' => $discount,
                    'delivery_fee' => $deliveryFee,
                    'order_number' => 'TMP-'.Str::uuid(),
                    'address' => $addressSnapshot,
                    'status' => $status,
                    'payment_status' => $paymentStatus,
                    'payment_method' => $paymentMethod,
                    'confirmed_at' => in_array($status, [OrderStatus::CONFIRMED, OrderStatus::PROCESSING, OrderStatus::SHIPPED, OrderStatus::DELIVERED], true) ? now() : null,
                    'admin_notes' => ! empty($validated['admin_notes']) ? Str::ucfirst(trim($validated['admin_notes'])) : null,
                ]);

                $orderNumber = 'ORD'.str_pad((string) $order->id, 8, '0', STR_PAD_LEFT);
                $order->update(['order_number' => $orderNumber]);

                Payment::create([
                    'order_id' => $order->id,
                    'user_id' => $retailer->id,
                    'gateway' => $paymentMethod === PaymentMethod::ONLINE ? 'manual_online' : 'cod',
                    'method' => $paymentMethod,
                    'status' => $paymentStatus,
                    'amount' => $totalAmount,
                    'currency' => 'INR',
                    'paid_at' => $isPaid ? now() : null,
                ]);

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

                return $order;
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
        $order->load(['items.variant.product', 'address', 'user', 'payments', 'invoice']);

        return Inertia::render('Admin/Orders/Show', [
            'order' => $order,
            'statuses' => OrderStatus::cases(),
            'paymentStatuses' => PaymentStatus::cases(),
        ]);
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

        DB::transaction(function () use ($order, $validated) {
            $existingItems = $order->items()->with('variant')->get()->keyBy('id');
            $submittedIds = collect($validated['items'])->pluck('id')->all();

            // Restore stock for removed items
            foreach ($existingItems->whereNotIn('id', $submittedIds) as $removedItem) {
                $removedItem->variant?->increment('stock', $removedItem->quantity);
            }
            $order->items()->whereNotIn('id', $submittedIds)->delete();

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

            $subtotal = (float) $order->items()->sum('total');
            $totalAmount = max(0, $subtotal - (float) $order->discount + (float) $order->delivery_fee);

            $adminNotes = array_key_exists('admin_notes', $validated)
                ? (filled($validated['admin_notes']) ? Str::ucfirst(trim($validated['admin_notes'])) : null)
                : $order->admin_notes;

            $order->update([
                'subtotal' => $subtotal,
                'total_amount' => $totalAmount,
                'admin_notes' => $adminNotes,
            ]);
        });

        $order->user?->notifySafely(new OrderUpdatedNotification($order->fresh(), 'edited'));

        return back()->with('success', 'Order updated successfully.');
    }

    public function updateStatus(UpdateOrderStatusRequest $request, Order $order): RedirectResponse
    {
        $newStatus = OrderStatus::from($request->validated('status'));
        $previousStatus = $order->status;
        $data = ['status' => $newStatus];

        match ($newStatus) {
            OrderStatus::CONFIRMED => $data['confirmed_at'] = $order->confirmed_at ?? now(),
            OrderStatus::SHIPPED => $data['shipped_at'] = $order->shipped_at ?? now(),
            OrderStatus::DELIVERED => $data['delivered_at'] = $order->delivered_at ?? now(),
            OrderStatus::CANCELLED => $data['cancelled_at'] = $order->cancelled_at ?? now(),
            default => null,
        };

        DB::transaction(function () use ($order, $data, $previousStatus, $newStatus, $request) {
            if ($previousStatus !== OrderStatus::CANCELLED && $newStatus === OrderStatus::CANCELLED) {
                foreach ($order->items()->with('variant')->get() as $item) {
                    $item->variant?->increment('stock', $item->quantity);
                }

                if ($order->is_b2b && $order->retailer_profile_id !== null) {
                    $hasDebit = LedgerEntry::query()
                        ->where('order_id', $order->id)
                        ->where('type', LedgerEntryType::Debit->value)
                        ->exists();

                    $alreadyReversed = LedgerEntry::query()
                        ->where('order_id', $order->id)
                        ->where('entry_type', LedgerSourceType::Refund->value)
                        ->exists();

                    if ($hasDebit && ! $alreadyReversed && (float) $order->total_amount > 0) {
                        $lockedProfile = RetailerProfile::query()
                            ->whereKey($order->retailer_profile_id)
                            ->lockForUpdate()
                            ->first();

                        if ($lockedProfile !== null) {
                            $newBalance = round((float) $lockedProfile->current_balance - (float) $order->total_amount, 2);
                            $lockedProfile->current_balance = $newBalance;
                            $lockedProfile->save();

                            LedgerEntry::query()->create([
                                'retailer_profile_id' => $lockedProfile->id,
                                'user_id' => $lockedProfile->user_id,
                                'type' => LedgerEntryType::Credit,
                                'entry_type' => LedgerSourceType::Refund,
                                'amount' => (float) $order->total_amount,
                                'balance_after' => $newBalance,
                                'order_id' => $order->id,
                                'description' => "Reversal for cancelled Order #{$order->order_number}",
                                'created_by' => $request->user()?->id,
                                'recorded_at' => now(),
                            ]);
                        }
                    }
                }

                if ($order->points_used > 0 && $order->user) {
                    $order->user->increment('loyalty_points', $order->points_used);
                    LoyaltyTransaction::create([
                        'user_id' => $order->user_id,
                        'type' => 'ORDER_REFUND',
                        'points' => $order->points_used,
                        'amount' => $order->discount,
                        'description' => "Refunded from cancelled Order #{$order->order_number}",
                        'order_id' => $order->id,
                    ]);
                }

                LoyaltyTransaction::where('order_id', $order->id)
                    ->where('type', 'ORDER_EARN_PENDING')
                    ->delete();

                $earnedPoints = (int) LoyaltyTransaction::where('order_id', $order->id)
                    ->where('type', 'ORDER_EARN')
                    ->sum('points');

                if ($earnedPoints > 0 && $order->user) {
                    $order->user->refresh();
                    $deductPoints = min($earnedPoints, max(0, (int) $order->user->loyalty_points));
                    if ($deductPoints > 0) {
                        $order->user->decrement('loyalty_points', $deductPoints);
                    }
                    LoyaltyTransaction::create([
                        'user_id' => $order->user_id,
                        'type' => 'ORDER_EARN_REVERSAL',
                        'points' => -$deductPoints,
                        'amount' => $order->total_amount,
                        'description' => "Reversed earned points from cancelled Order #{$order->order_number}",
                        'order_id' => $order->id,
                    ]);
                }
            } elseif ($previousStatus !== OrderStatus::DELIVERED && $newStatus === OrderStatus::DELIVERED) {
                $pendingEarned = LoyaltyTransaction::where('order_id', $order->id)
                    ->where('type', 'ORDER_EARN_PENDING')
                    ->get();

                $totalPendingPoints = (int) $pendingEarned->sum('points');
                if ($totalPendingPoints > 0 && $order->user) {
                    $order->user->increment('loyalty_points', $totalPendingPoints);
                    foreach ($pendingEarned as $tx) {
                        $tx->update([
                            'type' => 'ORDER_EARN',
                            'description' => "Earned on Order #{$order->order_number}",
                        ]);
                    }
                }
            } elseif ($previousStatus === OrderStatus::CANCELLED && $newStatus !== OrderStatus::CANCELLED) {
                foreach ($order->items()->with('variant')->get() as $item) {
                    if ($item->variant) {
                        $item->variant->decrement('stock', min($item->quantity, $item->variant->stock));
                    }
                }
            }

            $order->update($data);

            if ($order->user && ($newStatus === OrderStatus::DELIVERED || $previousStatus === OrderStatus::DELIVERED || $newStatus === OrderStatus::CANCELLED)) {
                app(LifetimeShoppingService::class)->syncForUser($order->user, $order);
            }
        });

        if ($previousStatus !== $newStatus) {
            $order->user?->notifySafely(
                new OrderUpdatedNotification($order->fresh(), 'status_changed', $previousStatus?->value)
            );
        }

        return back()->with('success', 'Order status updated successfully.');
    }

    public function updatePaymentStatus(Request $request, Order $order): RedirectResponse
    {
        $request->validate([
            'payment_status' => 'required',
            'refunded_amount' => 'nullable|numeric|min:0',
        ]);

        $newPaymentStatus = $request->input('payment_status');
        $updatePayload = ['payment_status' => $newPaymentStatus];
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
