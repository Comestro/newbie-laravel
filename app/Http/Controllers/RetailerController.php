<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Order;
use App\Models\Product;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class RetailerController extends Controller
{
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
