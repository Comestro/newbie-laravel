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

        $analytics = Order::analyticsFor();

        return Inertia::render('Admin/Dashboard', [
            'totalOrders' => $totalOrders,
            'totalCustomer' => $totalCustomer,
            'totalRevenue' => round($totalRevenue, 2),
            'unVerifiedRetailer' => $unVerifiedRetailer,
            'recentOrders' => $recentOrders,
            'charts' => $analytics['charts'],
            'statusCounts' => $analytics['statusCounts'],
        ]);
    }
}
