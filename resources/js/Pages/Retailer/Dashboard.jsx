import React from 'react';
import { Head, Link } from '@inertiajs/react';
import RetailerLayout from '../../Layouts/RetailerLayout';
import CategoryPieChart from '../../Components/Portal/CategoryPieChart';
import { getOrderStatusClass } from '../../utils/orderStatus';
import {
    Activity,
    ArrowRight,
    CheckCircle2,
    Coins,
    IndianRupee,
    ShieldCheck,
    ShoppingBag,
    Zap,
} from 'lucide-react';

export default function Dashboard({
    stats = {},
    recentOrders = [],
    statusCounts = {},
    categoryBreakdown = [],
    loyaltyPoints = 0,
    shopName,
    kycStatus = 'PENDING',
    canPlaceOrder = false,
    needsMembership = false,
}) {
    const totalOrders = Number(stats.totalOrders ?? 0);
    const totalSpent = Number(stats.totalSpent ?? 0);

    const cards = [
        {
            label: 'Total Orders',
            value: totalOrders,
            icon: ShoppingBag,
            tone: 'bg-blue-50 text-blue-600',
            href: '/retailer/orders',
        },
        {
            label: 'Delivered',
            value: stats.deliveredOrders ?? 0,
            icon: CheckCircle2,
            tone: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Total Purchases',
            value: `₹${totalSpent.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
            icon: IndianRupee,
            tone: 'bg-teal-50 text-teal-600',
        },
    ];

    const breakdownItems = [
        {
            label: 'Pending',
            count: statusCounts.PENDING || 0,
            bar: 'bg-amber-500',
            pill: 'text-amber-700 bg-amber-50',
        },
        {
            label: 'Confirmed & Processing',
            count:
                (statusCounts.CONFIRMED || 0) +
                (statusCounts.PROCESSING || 0) +
                (statusCounts.SHIPPED || 0),
            bar: 'bg-blue-500',
            pill: 'text-blue-700 bg-blue-50',
        },
        {
            label: 'Delivered',
            count: statusCounts.DELIVERED || 0,
            bar: 'bg-emerald-500',
            pill: 'text-emerald-700 bg-emerald-50',
        },
        {
            label: 'Cancelled',
            count: statusCounts.CANCELLED || 0,
            bar: 'bg-rose-400',
            pill: 'text-rose-700 bg-rose-50',
        },
    ];

    const nonCancelledCount = Math.max(0, totalOrders - (statusCounts.CANCELLED || 0));
    const avgOrderValue = nonCancelledCount > 0 ? totalSpent / nonCancelledCount : 0;

    return (
        <RetailerLayout
            title={shopName ? `${shopName} — Dashboard` : 'Retailer Dashboard'}
            subtitle="Overview of your wholesale purchases, order trends, and quick ordering"
            action={
                <Link
                    href="/retailer/quick-order"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
                >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Quick Order</span>
                </Link>
            }
        >
            <Head title="Retailer Dashboard - Newbie Service" />

            <div className="space-y-6">
                {!canPlaceOrder && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs text-amber-900">
                            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                                {needsMembership
                                    ? 'An active membership plan is required before placing wholesale orders.'
                                    : `Your KYC status is currently ${kycStatus}. Orders can be placed once KYC is verified.`}
                            </span>
                        </div>
                        <Link
                            href={needsMembership ? '/loyalty' : '/retailer/kyc'}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition"
                        >
                            {needsMembership ? 'View Membership' : 'Check KYC'}
                        </Link>
                    </div>
                )}

                {/* Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {cards.map((card) => {
                        const Icon = card.icon;
                        const CardWrapper = card.href ? Link : 'div';
                        return (
                            <CardWrapper
                                key={card.label}
                                href={card.href}
                                className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between hover:border-slate-200 transition"
                            >
                                <div>
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                        {card.label}
                                    </span>
                                    <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                                        {card.value}
                                    </p>
                                </div>
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </CardWrapper>
                        );
                    })}
                </div>

                {/* Category Share Pie Chart + Order Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                    <CategoryPieChart data={categoryBreakdown} />

                    <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs flex flex-col justify-between space-y-5">
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <Activity className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Order Breakdown</h3>
                                    <p className="text-[11px] text-slate-400">
                                        Distribution across {totalOrders} orders
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-3.5">
                                {breakdownItems.map((item) => {
                                    const pct = totalOrders > 0 ? Math.round((item.count / totalOrders) * 100) : 0;
                                    return (
                                        <div key={item.label} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-semibold text-slate-700">{item.label}</span>
                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${item.pill}`}>
                                                    {item.count} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full ${item.bar} transition-all duration-300`}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
                                <span className="text-xs font-semibold text-emerald-900">Avg. Order Value</span>
                                <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                                    ₹{avgOrderValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                </span>
                            </div>
                            <Link
                                href="/loyalty"
                                className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-between hover:bg-amber-50 transition"
                            >
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                                    <Coins className="w-3.5 h-3.5 text-amber-600" />
                                    Loyalty Points
                                </span>
                                <span className="text-sm font-extrabold text-amber-700 tabular-nums">
                                    {loyaltyPoints.toLocaleString('en-IN')} pts
                                </span>
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Recent Orders */}
                <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Recent Wholesale Orders</h3>
                            <p className="text-[11px] text-slate-400">Latest purchase requests from your store</p>
                        </div>
                        <Link
                            href="/retailer/orders"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700"
                        >
                            <span>All Orders</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    {recentOrders.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-400">
                            No orders placed yet. Start with Quick Order!
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-100">
                                    <tr>
                                        <th className="py-3 px-4">Order #</th>
                                        <th className="py-3 px-4">Date</th>
                                        <th className="py-3 px-4">Items</th>
                                        <th className="py-3 px-4">Status</th>
                                        <th className="py-3 px-4 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recentOrders.map((ord) => (
                                        <tr key={ord.id} className="hover:bg-slate-50/60 transition">
                                            <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                                <Link
                                                    href={`/order-view/${ord.order_number}`}
                                                    className="hover:text-emerald-700"
                                                >
                                                    #{ord.order_number}
                                                </Link>
                                            </td>
                                            <td className="py-3 px-4 text-slate-500">
                                                {new Date(ord.created_at).toLocaleDateString()}
                                            </td>
                                            <td className="py-3 px-4 text-slate-600">
                                                {ord.items?.length || 0} items
                                            </td>
                                            <td className="py-3 px-4">
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${getOrderStatusClass(
                                                        ord.status
                                                    )}`}
                                                >
                                                    {ord.status?.value || ord.status}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                                                ₹{Number(ord.total_amount).toFixed(2)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </RetailerLayout>
    );
}
