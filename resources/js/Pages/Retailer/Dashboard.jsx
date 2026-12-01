import React from 'react';
import { Head, Link } from '@inertiajs/react';
import RetailerLayout from '../../Layouts/RetailerLayout';
import { getOrderStatusClass } from '../../utils/orderStatus';
import { CheckCircle2, Clock, IndianRupee, ShieldCheck, ShoppingBag, Zap } from 'lucide-react';

export default function Dashboard({
    stats = {},
    recentOrders = [],
    shopName,
    kycStatus = 'PENDING',
    canPlaceOrder = false,
    needsMembership = false,
}) {
    const cards = [
        {
            label: 'Total Orders',
            value: stats.totalOrders ?? 0,
            icon: ShoppingBag,
            tone: 'bg-purple-50 text-purple-600',
        },
        {
            label: 'Active / Pending',
            value: stats.pendingOrders ?? 0,
            icon: Clock,
            tone: 'bg-amber-50 text-amber-600',
        },
        {
            label: 'Delivered',
            value: stats.deliveredOrders ?? 0,
            icon: CheckCircle2,
            tone: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Total Purchases',
            value: `₹${Number(stats.totalSpent ?? 0).toLocaleString('en-IN')}`,
            icon: IndianRupee,
            tone: 'bg-slate-100 text-slate-700',
        },
    ];

    return (
        <RetailerLayout
            title={shopName ? `${shopName} — Dashboard` : 'Retailer Dashboard'}
            subtitle="Overview of your wholesale purchases, KYC status, and quick ordering"
            action={
                <Link
                    href="/retailer/quick-order"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition"
                >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Quick Order</span>
                </Link>
            }
        >
            <Head title="Retailer Dashboard - Newbie Service" />

            <div className="space-y-5">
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

                {/* Stats Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {cards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <div
                                key={card.label}
                                className="bg-white rounded-xl border border-slate-100 shadow-xs p-4 flex items-center justify-between"
                            >
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        {card.label}
                                    </p>
                                    <p className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                                        {card.value}
                                    </p>
                                </div>
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.tone}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Recent Orders */}
                <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-sm font-bold text-slate-900">Recent Orders</h2>
                        <Link
                            href="/retailer/orders"
                            className="text-xs font-semibold text-purple-600 hover:text-purple-700"
                        >
                            View All →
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
                                        <th className="py-2.5 px-4">Order #</th>
                                        <th className="py-2.5 px-4">Date</th>
                                        <th className="py-2.5 px-4">Items</th>
                                        <th className="py-2.5 px-4">Status</th>
                                        <th className="py-2.5 px-4 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recentOrders.map((ord) => (
                                        <tr key={ord.id} className="hover:bg-slate-50/60">
                                            <td className="py-3 px-4 font-mono font-bold text-slate-900">
                                                <Link
                                                    href={`/order-view/${ord.order_number}`}
                                                    className="hover:text-purple-700"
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

