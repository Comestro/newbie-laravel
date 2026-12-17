<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentScope;
use App\Enums\PaymentStatus;
use App\Enums\RefundDestination;
use App\Enums\RefundStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\PayLaterTransaction;
use App\Models\Payment;
use App\Models\Refund;
use App\Models\RetailerProfile;
use App\Models\User;
use App\Services\PayLaterService;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function index(): Response
    {
        $totalOrders = Order::count();
        $totalCustomer = User::where('role', '!=', 'ADMIN')->count();

        $grossSales = (float) Order::where('status', '!=', OrderStatus::CANCELLED->value)->sum('subtotal');
        $totalDiscounts = (float) Order::where('status', '!=', OrderStatus::CANCELLED->value)->sum('discount');
        $netSales = (float) Order::where('status', '!=', OrderStatus::CANCELLED->value)->sum('total_amount');
        $cancelledSales = (float) Order::where('status', OrderStatus::CANCELLED->value)->sum('total_amount');
        $confirmedSales = (float) Order::whereNotIn('status', [OrderStatus::PENDING->value, OrderStatus::CANCELLED->value])->sum('total_amount');

        $codCollections = (float) Payment::where('status', PaymentStatus::PAID->value)
            ->where('payment_scope', PaymentScope::ORDER->value)
            ->where('method', PaymentMethod::COD->value)
            ->sum('amount');

        $razorpayCollections = (float) Payment::where('status', PaymentStatus::PAID->value)
            ->where('payment_scope', PaymentScope::ORDER->value)
            ->where('gateway', 'razorpay')
            ->sum('amount');

        $payLaterRepayments = (float) Payment::where('status', PaymentStatus::PAID->value)
            ->where('payment_scope', PaymentScope::PAY_LATER->value)
            ->sum('amount');

        $userBalances = PayLaterTransaction::query()
            ->selectRaw("
                user_id,
                COALESCE(SUM(CASE WHEN type IN ('PAYMENT','CANCELLATION','RETURN','CREDIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as credits,
                COALESCE(SUM(CASE WHEN type IN ('PURCHASE','REFUND','PAYMENT_REVERSAL','DEBIT_ADJUSTMENT') THEN amount ELSE 0 END), 0) as debits
            ")
            ->groupBy('user_id')
            ->get();

        $outstandingDuesPaise = 0;
        $excessFundsPaise = 0;
        foreach ($userBalances as $row) {
            $balPaise = PayLaterService::toPaise($row->credits) - PayLaterService::toPaise($row->debits);
            if ($balPaise < 0) {
                $outstandingDuesPaise += -$balPaise;
            } elseif ($balPaise > 0) {
                $excessFundsPaise += $balPaise;
            }
        }

        $internalRefundCredits = (float) Refund::where('status', RefundStatus::COMPLETED->value)
            ->where('refund_destination', RefundDestination::PAY_LATER_CREDIT->value)
            ->sum('amount');
        $loyaltyRefundAmount = (float) Refund::where('status', RefundStatus::COMPLETED->value)
            ->where('refund_destination', RefundDestination::LOYALTY_POINTS->value)
            ->sum('amount');
        $loyaltyRefundPoints = (int) Refund::where('status', RefundStatus::COMPLETED->value)
            ->where('refund_destination', RefundDestination::LOYALTY_POINTS->value)
            ->sum('converted_loyalty_points');
        $actualMonetaryRefunds = (float) Refund::where('status', RefundStatus::COMPLETED->value)
            ->whereNotIn('refund_destination', [
                RefundDestination::PAY_LATER_CREDIT->value,
                RefundDestination::LOYALTY_POINTS->value,
                RefundDestination::PAY_LATER_REVERSAL->value,
                RefundDestination::NONE->value,
            ])
            ->sum('amount');
        $paymentReversals = (float) PayLaterTransaction::where('type', 'PAYMENT_REVERSAL')->sum('amount');

        $totalRevenue = $codCollections + $razorpayCollections + $payLaterRepayments;
        $unVerifiedRetailer = RetailerProfile::where('status', 'PENDING')->count();
        $recentOrders = Order::with('user')->latest()->take(8)->get();

        $analytics = Order::analyticsFor();

        return Inertia::render('Admin/Dashboard', [
            'totalOrders' => $totalOrders,
            'totalCustomer' => $totalCustomer,
            'totalRevenue' => round($totalRevenue, 2),
            'confirmedSales' => round($confirmedSales, 2),
            'financialSummary' => [
                'gross_sales' => round($grossSales, 2),
                'total_discounts' => round($totalDiscounts, 2),
                'net_sales' => round($netSales, 2),
                'cancelled_sales' => round($cancelledSales, 2),
                'cod_collections' => round($codCollections, 2),
                'razorpay_collections' => round($razorpayCollections, 2),
                'pay_later_repayments' => round($payLaterRepayments, 2),
                'outstanding_pay_later_dues' => PayLaterService::toRupees($outstandingDuesPaise),
                'excess_customer_funds' => PayLaterService::toRupees($excessFundsPaise),
                'internal_refund_credits' => round($internalRefundCredits, 2),
                'loyalty_refund_amount' => round($loyaltyRefundAmount, 2),
                'loyalty_refund_points' => $loyaltyRefundPoints,
                'actual_monetary_refunds' => round($actualMonetaryRefunds, 2),
                'payment_reversals' => round($paymentReversals, 2),
            ],
            'unVerifiedRetailer' => $unVerifiedRetailer,
            'recentOrders' => $recentOrders,
            'charts' => $analytics['charts'],
            'statusCounts' => $analytics['statusCounts'],
        ]);
    }
}
