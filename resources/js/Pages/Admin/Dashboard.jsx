import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout, { useRecordPaymentModal } from '../../Layouts/AdminLayout';
import { getOrderStatusClass } from '../../utils/orderStatus';
import {
    ArrowRight,
    Banknote,
    Clock,
    Coins,
    IndianRupee,
    ShieldAlert,
    TrendingDown,
    Wallet,
} from 'lucide-react';

function formatInr(value) {
    return Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function DashboardContent({ kpis = {}, recentOrders = [], recentPayments = [], dueRetailers = [] }) {
    const { openPaymentModal } = useRecordPaymentModal();

    const kpiCards = [
        {
            label: 'Total Market Due',
            value: `₹${formatInr(kpis.totalMarketDue)}`,
            subtext:
                Number(kpis.totalAdvanceCredit || 0) > 0
                    ? `₹${formatInr(kpis.totalAdvanceCredit)} advance credit held`
                    : 'Outstanding Khata receivables',
            icon: TrendingDown,
            iconTone: 'bg-rose-50 text-rose-600 border border-rose-200',
            valueTone: 'text-rose-600',
            href: '/admin/retailers?filter=due',
        },
        {
            label: "Today's Cash Collected",
            value: `₹${formatInr(kpis.todaysCashCollected)}`,
            subtext: `Total collected today: ₹${formatInr(kpis.todaysTotalCollected)}`,
            icon: Banknote,
            iconTone: 'bg-emerald-50 text-emerald-600 border border-emerald-200',
            valueTone: 'text-emerald-600',
            href: '/admin/retailers',
        },
        {
            label: 'Pending Orders',
            value: Number(kpis.pendingOrders || 0).toLocaleString('en-IN'),
            subtext: 'Awaiting confirmation or dispatch',
            icon: Clock,
            iconTone: 'bg-amber-50 text-amber-600 border border-amber-200',
            valueTone: 'text-slate-900',
            href: '/admin/orders?tab=pending',
        },
        {
            label: 'Active Coins',
            value: Number(kpis.activeCoins || 0).toLocaleString('en-IN'),
            subtext: 'Circulating retailer reward balance',
            icon: Coins,
            iconTone: 'bg-amber-50 text-amber-500 border border-amber-200',
            valueTone: 'text-amber-600',
            href: '/admin/products',
        },
    ];

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {Number(kpis.pendingKyc || 0) > 0 && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm text-amber-900 font-medium">
                        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                            {kpis.pendingKyc} retailer {kpis.pendingKyc === 1 ? 'application is' : 'applications are'}{' '}
                            awaiting KYC verification before placing wholesale orders.
                        </span>
                    </div>
                    <Link
                        href="/admin/review-retailer?status=PENDING"
                        className="min-h-[40px] inline-flex items-center justify-center px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0 transition"
                    >
                        Review KYC Queue
                    </Link>
                </div>
            )}

            {/* 4 Primary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {kpiCards.map((card) => {
                    const Icon = card.icon;
                    return (
                        <Link
                            key={card.label}
                            href={card.href}
                            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:border-slate-300 transition flex flex-col justify-between gap-3"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    {card.label}
                                </span>
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconTone}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </div>
                            <div>
                                <p className={`text-2xl font-extrabold tabular-nums tracking-tight ${card.valueTone}`}>
                                    {card.value}
                                </p>
                                <p className="text-xs text-slate-500 mt-1 tabular-nums">{card.subtext}</p>
                            </div>
                        </Link>
                    );
                })}
            </div>

            {/* Main Grid: Recent Orders + Quick Khata Dues & Recent Collections */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Orders (2/3) */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Recent Orders</h2>
                            <p className="text-xs text-slate-500">Latest wholesale & storefront orders</p>
                        </div>
                        <Link
                            href="/admin/orders"
                            className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-slate-700"
                        >
                            <span>Manage All</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="py-3 px-4">Order #</th>
                                    <th className="py-3 px-4">Retailer / Buyer</th>
                                    <th className="py-3 px-4">Items</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {recentOrders.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-10 text-center text-slate-400">
                                            No orders recorded yet.
                                        </td>
                                    </tr>
                                ) : (
                                    recentOrders.map((order) => {
                                        const buyerName =
                                            order.retailer_profile?.shop_name || order.user?.name || 'Customer';
                                        const statusVal = order.status?.value || order.status;
                                        return (
                                            <tr key={order.id} className="hover:bg-slate-50/80 transition">
                                                <td className="py-3 px-4 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                    <Link href={`/admin/orders/${order.id}`} className="hover:underline">
                                                        {order.order_number}
                                                    </Link>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <div className="font-semibold text-slate-800">{buyerName}</div>
                                                    {order.retailer_profile && (
                                                        <div className="text-[11px] text-slate-400">
                                                            {order.user?.name}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4 text-slate-600 tabular-nums">
                                                    {order.items?.length || 0} lines
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span
                                                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getOrderStatusClass(
                                                            statusVal
                                                        )}`}
                                                    >
                                                        {statusVal}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                    ₹{formatInr(order.total_amount)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Right Column: Top Market Dues + Recent Cash Collections */}
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <Wallet className="w-4 h-4 text-rose-600" />
                                <h2 className="text-sm font-bold text-slate-900">Top Khata Dues</h2>
                            </div>
                            <Link href="/admin/retailers?filter=due" className="text-xs font-bold text-slate-700 hover:text-slate-900">
                                View All
                            </Link>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {dueRetailers.length === 0 ? (
                                <p className="py-8 px-5 text-center text-xs text-slate-400">
                                    All retailer Khata balances are settled.
                                </p>
                            ) : (
                                dueRetailers.map((r) => (
                                    <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <Link
                                                href={`/admin/retailers/${r.id}`}
                                                className="text-sm font-bold text-slate-900 hover:underline truncate block"
                                            >
                                                {r.shop_name}
                                            </Link>
                                            <p className="text-xs font-bold text-rose-600 tabular-nums mt-0.5">
                                                ₹{formatInr(r.current_balance)} Due
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => openPaymentModal(r.id)}
                                            className="min-h-[40px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold shrink-0 transition cursor-pointer"
                                        >
                                            Collect
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                            <IndianRupee className="w-4 h-4 text-emerald-600" />
                            <h2 className="text-sm font-bold text-slate-900">Recent Cash & Payments</h2>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {recentPayments.length === 0 ? (
                                <p className="py-8 px-5 text-center text-xs text-slate-400">No payments recorded yet.</p>
                            ) : (
                                recentPayments.map((p) => (
                                    <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-slate-900 truncate">{p.shop_name}</p>
                                            <p className="text-[11px] text-slate-500">
                                                {p.method} {p.payment_number ? `• ${p.payment_number}` : ''}
                                            </p>
                                        </div>
                                        <span className="text-xs font-extrabold text-emerald-600 tabular-nums shrink-0">
                                            +₹{formatInr(p.amount)}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function Dashboard(props) {
    return (
        <AdminLayout
            title="Admin Dashboard"
            subtitle="Khata receivables, today's cash collection, pending dispatch & coin balances"
        >
            <Head title="Admin Dashboard" />
            <DashboardContent {...props} />
        </AdminLayout>
    );
}
