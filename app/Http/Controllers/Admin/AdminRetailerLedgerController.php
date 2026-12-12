<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpsertRetailerMoqRequest;
use App\Models\Product;
use App\Models\RetailerProductMoq;
use App\Models\RetailerProfile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminRetailerLedgerController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', RetailerProfile::class);

        $filter = (string) $request->query('filter', 'all');
        $search = trim((string) $request->query('search', ''));

        $retailers = RetailerProfile::query()
            ->with(['user'])
            ->withCount(['orders', 'payments', 'productMoqs'])
            ->when($filter === 'due', fn ($q) => $q->where('current_balance', '>', 0))
            ->when($filter === 'advance', fn ($q) => $q->where('current_balance', '<', 0))
            ->when($filter === 'settled', fn ($q) => $q->where('current_balance', '=', 0))
            ->when($filter === 'pending_kyc', fn ($q) => $q->where('status', 'PENDING'))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('shop_name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhere('gst_number', 'like', "%{$search}%")
                        ->orWhereHas('user', function ($uq) use ($search): void {
                            $uq->where('name', 'like', "%{$search}%")
                                ->orWhere('email', 'like', "%{$search}%")
                                ->orWhere('phone', 'like', "%{$search}%");
                        });
                });
            })
            ->orderByDesc('current_balance')
            ->orderBy('shop_name')
            ->get()
            ->map(fn (RetailerProfile $profile): array => [
                'id' => $profile->id,
                'user_id' => $profile->user_id,
                'shop_name' => $profile->shop_name,
                'owner_name' => $profile->user?->name ?? 'Unknown',
                'email' => $profile->user?->email,
                'phone' => $profile->phone ?: $profile->user?->phone,
                'gst_number' => $profile->gst_number,
                'kyc_status' => $profile->status ?? 'PENDING',
                'is_active' => (bool) ($profile->user?->is_active ?? true),
                'current_balance' => round((float) $profile->current_balance, 2),
                'due_amount' => $profile->dueAmount(),
                'advance_amount' => $profile->advanceAmount(),
                'balance_status' => $profile->balanceStatus(),
                'coin_balance' => (int) $profile->coin_balance,
                'orders_count' => (int) $profile->orders_count,
                'payments_count' => (int) $profile->payments_count,
                'moqs_count' => (int) $profile->product_moqs_count,
            ]);

        $summary = [
            'totalRetailers' => RetailerProfile::query()->count(),
            'totalDue' => round((float) RetailerProfile::query()->where('current_balance', '>', 0)->sum('current_balance'), 2),
            'totalAdvance' => round((float) abs((float) RetailerProfile::query()->where('current_balance', '<', 0)->sum('current_balance')), 2),
            'totalCoins' => (int) RetailerProfile::query()->sum('coin_balance'),
            'pendingKyc' => RetailerProfile::query()->where('status', 'PENDING')->count(),
        ];

        return Inertia::render('Admin/Retailers/Index', [
            'retailers' => $retailers,
            'summary' => $summary,
            'filters' => [
                'filter' => $filter,
                'search' => $search,
            ],
        ]);
    }

    public function show(RetailerProfile $retailerProfile): Response
    {
        $this->authorize('view', $retailerProfile);

        $retailerProfile->load([
            'user',
            'productMoqs.product',
            'ledgerEntries' => fn ($q) => $q->with(['order', 'payment', 'creator'])->latest('id')->limit(100),
            'coinTransactions' => fn ($q) => $q->with(['payment', 'order', 'creator'])->latest('id')->limit(50),
        ]);

        $products = Product::query()
            ->orderBy('name')
            ->get(['id', 'name', 'sku', 'unit', 'price', 'default_min_qty', 'is_active', 'status']);

        $moqsByProduct = $retailerProfile->productMoqs->keyBy('product_id');

        return Inertia::render('Admin/Retailers/Show', [
            'retailer' => [
                'id' => $retailerProfile->id,
                'user_id' => $retailerProfile->user_id,
                'shop_name' => $retailerProfile->shop_name,
                'shop_address' => $retailerProfile->shop_address,
                'gst_number' => $retailerProfile->gst_number,
                'phone' => $retailerProfile->phone ?: $retailerProfile->user?->phone,
                'owner_name' => $retailerProfile->user?->name ?? 'Unknown',
                'email' => $retailerProfile->user?->email,
                'kyc_status' => $retailerProfile->status ?? 'PENDING',
                'is_active' => (bool) ($retailerProfile->user?->is_active ?? true),
                'current_balance' => round((float) $retailerProfile->current_balance, 2),
                'due_amount' => $retailerProfile->dueAmount(),
                'advance_amount' => $retailerProfile->advanceAmount(),
                'balance_status' => $retailerProfile->balanceStatus(),
                'coin_balance' => (int) $retailerProfile->coin_balance,
                'credit_limit' => $retailerProfile->credit_limit !== null ? (float) $retailerProfile->credit_limit : null,
                'approved_at' => $retailerProfile->approved_at?->toISOString(),
            ],
            'ledgerEntries' => $retailerProfile->ledgerEntries->map(fn ($entry): array => [
                'id' => $entry->id,
                'type' => $entry->type->value,
                'entry_type' => $entry->entry_type->value,
                'amount' => (float) $entry->amount,
                'balance_after' => (float) $entry->balance_after,
                'description' => $entry->description,
                'order_id' => $entry->order_id,
                'order_number' => $entry->order?->order_number,
                'payment_id' => $entry->payment_id,
                'payment_number' => $entry->payment?->payment_number,
                'payment_method' => $entry->payment?->method?->value,
                'created_by_name' => $entry->creator?->name,
                'recorded_at' => ($entry->recorded_at ?? $entry->created_at)?->toISOString(),
            ]),
            'coinTransactions' => $retailerProfile->coinTransactions->map(fn ($tx): array => [
                'id' => $tx->id,
                'type' => $tx->type->value,
                'coins' => (int) $tx->coins,
                'balance_after' => (int) $tx->balance_after,
                'description' => $tx->description,
                'created_by_name' => $tx->creator?->name,
                'created_at' => $tx->created_at?->toISOString(),
            ]),
            'moqOverrides' => $retailerProfile->productMoqs->map(fn (RetailerProductMoq $moq): array => [
                'id' => $moq->id,
                'product_id' => $moq->product_id,
                'product_name' => $moq->product?->name,
                'sku' => $moq->product?->sku,
                'unit' => $moq->product?->unit,
                'global_min_qty' => (int) ($moq->product?->default_min_qty ?? 1),
                'global_price' => (float) ($moq->product?->price ?? 0),
                'min_qty' => (int) $moq->min_qty,
                'custom_price' => $moq->custom_price !== null ? (float) $moq->custom_price : null,
            ])->values(),
            'products' => $products->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'sku' => $product->sku,
                'unit' => $product->unit,
                'price' => (float) $product->price,
                'default_min_qty' => (int) $product->default_min_qty,
                'is_active' => (bool) $product->is_active,
                'override' => $moqsByProduct->has($product->id) ? [
                    'id' => $moqsByProduct->get($product->id)->id,
                    'min_qty' => (int) $moqsByProduct->get($product->id)->min_qty,
                    'custom_price' => $moqsByProduct->get($product->id)->custom_price !== null
                        ? (float) $moqsByProduct->get($product->id)->custom_price
                        : null,
                ] : null,
            ]),
        ]);
    }

    public function upsertMoq(UpsertRetailerMoqRequest $request, RetailerProfile $retailerProfile): RedirectResponse
    {
        $validated = $request->validated();

        RetailerProductMoq::query()->updateOrCreate(
            [
                'retailer_profile_id' => $retailerProfile->id,
                'product_id' => (int) $validated['product_id'],
            ],
            [
                'min_qty' => (int) $validated['min_qty'],
                'custom_price' => $validated['custom_price'] !== null && $validated['custom_price'] !== ''
                    ? round((float) $validated['custom_price'], 2)
                    : null,
            ]
        );

        return back()->with('success', 'Custom MOQ override saved.');
    }

    public function destroyMoq(RetailerProfile $retailerProfile, RetailerProductMoq $moq): RedirectResponse
    {
        $this->authorize('manageMoqs', $retailerProfile);

        if ((int) $moq->retailer_profile_id !== (int) $retailerProfile->id) {
            abort(404);
        }

        $moq->delete();

        return back()->with('success', 'Custom MOQ override removed (reverted to global MOQ).');
    }
}
