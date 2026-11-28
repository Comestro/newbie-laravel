<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\RetailerProfile;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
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
        $recentOrders = Order::with('user')->latest()->take(8)->get();

        $allOrders = Order::select(['id', 'total_amount', 'status', 'created_at'])
            ->where('created_at', '>=', now()->subMonths(11)->startOfMonth())
            ->get();

        $charts = [
            '7d' => $this->buildDailySeries($allOrders, 7),
            '30d' => $this->buildDailySeries($allOrders, 30),
            '12m' => $this->buildMonthlySeries($allOrders, 12),
        ];

        $statusCounts = Order::selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(fn ($v) => (int) $v)
            ->toArray();

        return Inertia::render('Admin/Dashboard', [
            'totalOrders' => $totalOrders,
            'totalCustomer' => $totalCustomer,
            'totalRevenue' => round($totalRevenue, 2),
            'unVerifiedRetailer' => $unVerifiedRetailer,
            'recentOrders' => $recentOrders,
            'charts' => $charts,
            'statusCounts' => $statusCounts,
        ]);
    }

    private function buildDailySeries(Collection $orders, int $days): array
    {
        $start = now()->subDays($days - 1)->startOfDay();
        $grouped = $orders
            ->filter(fn ($o) => $o->created_at && $o->created_at->gte($start))
            ->groupBy(fn ($o) => $o->created_at->format('Y-m-d'));

        $series = [];
        for ($i = 0; $i < $days; $i++) {
            $date = $start->copy()->addDays($i);
            $series[] = $this->summarizeOrders($grouped->get($date->format('Y-m-d'), collect()), $date->format('d M'));
        }

        return $series;
    }

    private function buildMonthlySeries(Collection $orders, int $months): array
    {
        $start = now()->subMonths($months - 1)->startOfMonth();
        $grouped = $orders
            ->filter(fn ($o) => $o->created_at && $o->created_at->gte($start))
            ->groupBy(fn ($o) => $o->created_at->format('Y-m'));

        $series = [];
        for ($i = 0; $i < $months; $i++) {
            $month = $start->copy()->addMonths($i);
            $series[] = $this->summarizeOrders($grouped->get($month->format('Y-m'), collect()), $month->format('M Y'));
        }

        return $series;
    }

    private function summarizeOrders(Collection $orders, string $label): array
    {
        return [
            'label' => $label,
            'orders' => $orders->count(),
            'revenue' => round((float) $orders->filter(fn ($o) => $this->isRevenueOrder($o))->sum('total_amount'), 2),
        ];
    }

    private function isRevenueOrder(Order $order): bool
    {
        $status = $order->status instanceof \BackedEnum ? $order->status->value : (string) $order->status;
        return strtoupper($status) !== OrderStatus::CANCELLED->value;
    }
}
