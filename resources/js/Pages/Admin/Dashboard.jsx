import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import SalesRevenueChart from '../../Components/Admin/SalesRevenueChart';
import { getOrderStatusClass } from '../../utils/orderStatus';
import { ShoppingBag, Users, DollarSign, ShieldAlert, ArrowRight, Activity } from 'lucide-react';

export default function Dashboard({
    totalOrders = 0,
    totalCustomer = 0,
    totalRevenue = 0,
    unVerifiedRetailer = 0,
    recentOrders = [],
    charts = {},
    statusCounts = {},
}) {
    const formatMoney = (value) => {
        const num = Number(value || 0);
        return Number.isInteger(num)
            ? num.toLocaleString('en-IN')
            : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const stats = [
        { label: 'Total Orders', value: totalOrders, icon: ShoppingBag, color: 'text-slate-700 bg-slate-100 border-slate-200' },
        { label: 'Total Users', value: totalCustomer, icon: Users, color: 'text-brand-700 bg-brand-50 border-brand-200' },
        {
            label: 'Total Revenue',
            value: `₹${formatMoney(totalRevenue)}`,
            icon: DollarSign,
            color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        },
        {
            label: 'Pending KYC',
            value: unVerifiedRetailer,
            icon: ShieldAlert,
            color: 'text-amber-700 bg-amber-50 border-amber-200',
            href: '/admin/review-retailer',
        },
    ];

    const breakdownItems = [
        { label: 'Pending', count: statusCounts.PENDING || 0, bar: 'bg-amber-500', pill: 'text-amber-700 bg-amber-50' },
        {
            label: 'Confirmed & Processing',
            count: (statusCounts.CONFIRMED || 0) + (statusCounts.PROCESSING || 0) + (statusCounts.SHIPPED || 0),
            bar: 'bg-blue-500',
            pill: 'text-blue-700 bg-blue-50',
        },
        { label: 'Delivered', count: statusCounts.DELIVERED || 0, bar: 'bg-emerald-500', pill: 'text-emerald-700 bg-emerald-50' },
        { label: 'Cancelled', count: statusCounts.CANCELLED || 0, bar: 'bg-rose-400', pill: 'text-rose-700 bg-rose-50' },
    ];

    const nonCancelledCount = Math.max(0, totalOrders - (statusCounts.CANCELLED || 0));
    const avgOrderValue = nonCancelledCount > 0 ? Number(totalRevenue || 0) / nonCancelledCount : 0;

    return (
        <AdminLayout title="Admin Dashboard" subtitle="Store performance and pending tasks overview">
            <Head title="Admin Dashboard" />

            <div className="space-y-4 sm:space-y-6">
                {/* Metric Cards (2x2 on mobile, 4-col on desktop) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    {stats.map((s, idx) => {
                        const Icon = s.icon;
                        const CardWrapper = s.href ? Link : 'div';
                        return (
                            <CardWrapper
                                key={idx}
                                href={s.href}
                                className={`bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 transition ${
                                    s.href ? 'hover:border-brand-600/60' : ''
                                }`}
                            >
                                <div className="min-w-0">
                                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
                                        {s.label}
                                    </span>
                                    <p className="text-lg sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums truncate">
                                        {s.value}
                                    </p>
                                </div>
                                <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center shrink-0 ${s.color}`}>
                                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                                </div>
                            </CardWrapper>
                        );
                    })}
                </div>

                {/* Sales & Revenue Analytics + Order Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-stretch">
                    <div className="lg:col-span-2 min-w-0">
                        <SalesRevenueChart charts={charts} />
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between space-y-5">
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                                    <Activity className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Order Breakdown</h3>
                                    <p className="text-[11px] text-slate-500">Distribution across {totalOrders} orders</p>
                                </div>
                            </div>

                            <div className="space-y-3.5">
                                {breakdownItems.map((item) => {
                                    const pct = totalOrders > 0 ? Math.round((item.count / totalOrders) * 100) : 0;
                                    return (
                                        <div key={item.label} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs gap-2">
                                                <span className="font-semibold text-slate-700 truncate">{item.label}</span>
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 tabular-nums ${item.pill}`}>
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

                        <div className="p-3.5 rounded-lg bg-brand-50 border border-brand-200 flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-brand-800">Avg. Order Value</span>
                            <span className="text-base font-bold text-brand-800 tabular-nums">
                                ₹{formatMoney(avgOrderValue)}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Recent Orders */}
                <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900">Recent Orders</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Latest purchase requests made across store</p>
                        </div>
                        <Link
                            href="/admin/orders"
                            className="text-xs font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                            <span>All Orders</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    {recentOrders.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No recent orders found.</p>
                    ) : (
                        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                            <table className="w-full min-w-[540px] text-left text-xs">
                                <thead className="bg-slate-50 border-y border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="py-2.5 px-3">Order</th>
                                        <th className="py-2.5 px-3">Customer</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3">Total</th>
                                        <th className="py-2.5 px-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recentOrders.map((ord) => (
                                        <tr key={ord.id} className="hover:bg-slate-50 transition">
                                            <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                                                #{ord.order_number}
                                            </td>
                                            <td className="py-3 px-3 text-slate-600">
                                                {ord.user?.name || 'Guest Customer'}
                                            </td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getOrderStatusClass(ord.status)}`}>
                                                    {ord.status?.value || ord.status}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                ₹{formatMoney(ord.total_amount)}
                                            </td>
                                            <td className="py-3 px-3 text-right whitespace-nowrap">
                                                <Link
                                                    href={`/admin/orders/${ord.id}`}
                                                    className="text-brand-700 hover:text-brand-800 font-semibold whitespace-nowrap"
                                                >
                                                    Manage &rarr;
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
