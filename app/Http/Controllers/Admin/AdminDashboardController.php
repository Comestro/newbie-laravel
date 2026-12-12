<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Models\RetailerProfile;
use App\Models\User;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function index(): Response
    {
        $totalOrders = Order::count();
        $totalCustomer = User::where('role', '!=', 'ADMIN')->count();
        $totalRevenue = (float) Order::where('status', '!=', OrderStatus::CANCELLED->value)->sum('total_amount');
        $unVerifiedRetailer = RetailerProfile::where('status', 'PENDING')->count();

        $totalMarketDue = round((float) RetailerProfile::query()->where('current_balance', '>', 0)->sum('current_balance'), 2);
        $totalAdvanceCredit = round((float) abs((float) RetailerProfile::query()->where('current_balance', '<', 0)->sum('current_balance')), 2);
        $pendingOrders = Order::query()->where('status', OrderStatus::PENDING->value)->count();
        $activeCoins = (int) RetailerProfile::query()->sum('coin_balance');

        $todayStart = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $todaysPaidQuery = Payment::query()
            ->where('status', PaymentStatus::PAID->value)
            ->where(function ($q) use ($todayStart, $todayEnd): void {
                $q->whereBetween('received_at', [$todayStart, $todayEnd])
                    ->orWhere(function ($sub) use ($todayStart, $todayEnd): void {
                        $sub->whereNull('received_at')
                            ->whereBetween('paid_at', [$todayStart, $todayEnd]);
                    })
                    ->orWhere(function ($sub) use ($todayStart, $todayEnd): void {
                        $sub->whereNull('received_at')
                            ->whereNull('paid_at')
                            ->whereBetween('created_at', [$todayStart, $todayEnd]);
                    });
            });

        $todaysCashCollected = round((float) (clone $todaysPaidQuery)
            ->whereIn('method', [PaymentMethod::CASH->value, PaymentMethod::COD->value])
            ->sum('amount'), 2);

        $todaysTotalCollected = round((float) (clone $todaysPaidQuery)->sum('amount'), 2);

        $recentOrders = Order::query()
            ->with(['user', 'retailerProfile', 'items'])
            ->latest()
            ->take(10)
            ->get();

        $recentPayments = Payment::query()
            ->with(['retailerProfile', 'user', 'recordedBy'])
            ->where('status', PaymentStatus::PAID->value)
            ->latest('id')
            ->take(6)
            ->get()
            ->map(fn (Payment $payment): array => [
                'id' => $payment->id,
                'payment_number' => $payment->payment_number,
                'shop_name' => $payment->retailerProfile?->shop_name ?? $payment->user?->name ?? 'Customer',
                'retailer_profile_id' => $payment->retailer_profile_id,
                'amount' => (float) $payment->amount,
                'method' => $payment->method instanceof \BackedEnum ? $payment->method->value : (string) $payment->method,
                'recorded_by_name' => $payment->recordedBy?->name,
                'received_at' => ($payment->received_at ?? $payment->paid_at ?? $payment->created_at)?->toISOString(),
            ]);

        $dueRetailers = RetailerProfile::query()
            ->with('user')
            ->where('current_balance', '>', 0)
            ->orderByDesc('current_balance')
            ->take(5)
            ->get()
            ->map(fn (RetailerProfile $profile): array => [
                'id' => $profile->id,
                'shop_name' => $profile->shop_name,
                'owner_name' => $profile->user?->name,
                'phone' => $profile->phone ?: $profile->user?->phone,
                'current_balance' => round((float) $profile->current_balance, 2),
                'coin_balance' => (int) $profile->coin_balance,
            ]);

        $analytics = Order::analyticsFor();

        return Inertia::render('Admin/Dashboard', [
            'kpis' => [
                'totalMarketDue' => $totalMarketDue,
                'totalAdvanceCredit' => $totalAdvanceCredit,
                'todaysCashCollected' => $todaysCashCollected,
                'todaysTotalCollected' => $todaysTotalCollected,
                'pendingOrders' => $pendingOrders,
                'activeCoins' => $activeCoins,
                'pendingKyc' => $unVerifiedRetailer,
            ],
            'totalOrders' => $totalOrders,
            'totalCustomer' => $totalCustomer,
            'totalRevenue' => round($totalRevenue, 2),
            'unVerifiedRetailer' => $unVerifiedRetailer,
            'recentOrders' => $recentOrders,
            'recentPayments' => $recentPayments,
            'dueRetailers' => $dueRetailers,
            'charts' => $analytics['charts'],
            'statusCounts' => $analytics['statusCounts'],
        ]);
    }
}
