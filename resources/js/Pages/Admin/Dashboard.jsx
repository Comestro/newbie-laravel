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
    confirmedSales = 0,
    financialSummary = {},
    unVerifiedRetailer = 0,
    recentOrders = [],
    charts = {},
    statusCounts = {},
}) {
    const stats = [
        { label: 'Total Orders', value: totalOrders, icon: ShoppingBag, color: 'text-blue-600 bg-blue-50' },
        {
            label: 'Confirmed Sales',
            value: `₹${Number(confirmedSales || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
            icon: Users,
            color: 'text-purple-600 bg-purple-50',
        },
        {
            label: 'Payment Collections',
            value: `₹${Number(totalRevenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
            icon: DollarSign,
            color: 'text-emerald-600 bg-emerald-50',
        },
        {
            label: 'Pending KYC',
            value: unVerifiedRetailer,
            icon: ShieldAlert,
            color: 'text-amber-600 bg-amber-50',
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

            <div className="space-y-6">
                {/* Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {stats.map((s, idx) => {
                        const Icon = s.icon;
                        const CardWrapper = s.href ? Link : 'div';
                        return (
                            <CardWrapper
                                key={idx}
                                href={s.href}
                                className="bg-white p-5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between hover:border-slate-200 transition"
                            >
                                <div>
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{s.label}</span>
                                    <p className="text-2xl font-black text-slate-900 mt-1">{s.value}</p>
                                </div>
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${s.color}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </CardWrapper>
                        );
                    })}
                </div>

                {/* Collections & Pay Later Summary */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-white px-4 py-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">COD Collections</span>
                        <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                            ₹{Number(financialSummary.cod_collections || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="bg-white px-4 py-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Razorpay Collections</span>
                        <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                            ₹{Number(financialSummary.razorpay_collections || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="bg-white px-4 py-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pay Later Repayments</span>
                        <p className="text-sm font-bold text-emerald-700 mt-0.5 tabular-nums">
                            ₹{Number(financialSummary.pay_later_repayments || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="bg-white px-4 py-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Outstanding Pay Later Dues</span>
                        <p className="text-sm font-bold text-rose-600 mt-0.5 tabular-nums">
                            ₹{Number(financialSummary.outstanding_pay_later_dues || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </p>
                    </div>
                </div>

                {/* Sales & Revenue Analytics + Order Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                    <div className="lg:col-span-2">
                        <SalesRevenueChart charts={charts} />
                    </div>

                    <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs flex flex-col justify-between space-y-5">
                        <div>
                            <div className="flex items-center gap-2 mb-4">
                                <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                                    <Activity className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Order Breakdown</h3>
                                    <p className="text-[11px] text-slate-400">Distribution across {totalOrders} orders</p>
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

                        <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-100 flex items-center justify-between">
                            <span className="text-xs font-semibold text-purple-900">Avg. Order Value</span>
                            <span className="text-base font-extrabold text-purple-700">
                                ₹{avgOrderValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Recent Orders */}
                <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Recent Orders</h3>
                            <p className="text-xs text-slate-400 mt-0.5">Latest purchase requests made across store</p>
                        </div>
                        <Link
                            href="/admin/orders"
                            className="text-xs font-bold text-purple-600 hover:text-purple-700 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                            <span>All Orders</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    {recentOrders.length === 0 ? (
                        <p className="text-xs text-slate-400 py-6 text-center">No recent orders found.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase">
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
                                        <tr key={ord.id} className="hover:bg-slate-50/50 transition">
                                            <td className="py-3 px-3 font-mono font-bold text-slate-900">
                                                #{ord.order_number}
                                            </td>
                                            <td className="py-3 px-3 text-slate-600">
                                                {ord.user?.name || 'Guest Customer'}
                                            </td>
                                            <td className="py-3 px-3">
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getOrderStatusClass(ord.status)}`}>
                                                    {ord.status?.value || ord.status}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 font-bold text-slate-900">
                                                ₹{ord.total_amount}
                                            </td>
                                            <td className="py-3 px-3 text-right whitespace-nowrap">
                                                <Link
                                                    href={`/admin/orders/${ord.id}`}
                                                    className="text-purple-600 hover:text-purple-700 font-bold whitespace-nowrap"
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
