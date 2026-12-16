<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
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
        $totalRevenue = (float) Payment::where('status', PaymentStatus::PAID->value)->sum('amount');
        $confirmedSales = (float) Order::whereNotIn('status', [OrderStatus::PENDING->value, OrderStatus::CANCELLED->value])->sum('total_amount');
        $unVerifiedRetailer = RetailerProfile::where('status', 'PENDING')->count();
        $recentOrders = Order::with('user')->latest()->take(8)->get();

        $analytics = Order::analyticsFor();

        return Inertia::render('Admin/Dashboard', [
            'totalOrders' => $totalOrders,
            'totalCustomer' => $totalCustomer,
            'totalRevenue' => round($totalRevenue, 2),
            'confirmedSales' => round($confirmedSales, 2),
            'unVerifiedRetailer' => $unVerifiedRetailer,
            'recentOrders' => $recentOrders,
            'charts' => $analytics['charts'],
            'statusCounts' => $analytics['statusCounts'],
        ]);
    }
}
