import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { getOrderStatusClass } from '../../../utils/orderStatus';
import {
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Eye,
    PackageCheck,
    Plus,
    Receipt,
    Search,
    Truck,
} from 'lucide-react';

function formatInr(value) {
    return Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function getNextTransition(status) {
    const s = String(status?.value || status || '').toUpperCase();
    if (s === 'PENDING') return { next: 'CONFIRMED', label: 'Confirm', tone: 'bg-slate-900 hover:bg-slate-800 text-white' };
    if (s === 'CONFIRMED' || s === 'PROCESSING') {
        return { next: 'SHIPPED', label: 'Dispatch', tone: 'bg-sky-600 hover:bg-sky-700 text-white' };
    }
    if (s === 'SHIPPED') return { next: 'DELIVERED', label: 'Deliver', tone: 'bg-emerald-600 hover:bg-emerald-700 text-white' };
    return null;
}

export default function Index({ orders, tabCounts = {}, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [expandedOrderId, setExpandedOrderId] = useState(null);
    const activeTab = filters.tab || 'all';

    const tabs = [
        { key: 'all', label: 'All', count: tabCounts.all ?? 0 },
        { key: 'pending', label: 'Pending', count: tabCounts.pending ?? 0 },
        { key: 'dispatched', label: 'Dispatched', count: tabCounts.dispatched ?? 0 },
        { key: 'delivered', label: 'Delivered', count: tabCounts.delivered ?? 0 },
        { key: 'cancelled', label: 'Cancelled', count: tabCounts.cancelled ?? 0 },
    ];

    const applyFilters = (overrides = {}) => {
        const nextTab = overrides.tab !== undefined ? overrides.tab : activeTab;
        const nextSearch = overrides.search !== undefined ? overrides.search : search;
        const query = {};
        if (nextTab && nextTab !== 'all') query.tab = nextTab;
        if (nextSearch && nextSearch.trim()) query.search = nextSearch.trim();

        router.get('/admin/orders', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleTransition = (orderId, nextStatus) => {
        router.post(
            route('admin.orders.status', orderId),
            { status: nextStatus },
            { preserveScroll: true }
        );
    };

    return (
        <AdminLayout
            title="Orders Management"
            subtitle="Filterable dispatch pipeline, one-click status updates & order item inspection"
            action={
                <Link
                    href="/admin/orders/create"
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold transition whitespace-nowrap"
                >
                    <Plus className="w-4 h-4" />
                    <span>Quick Bill</span>
                </Link>
            }
        >
            <Head title="Orders - Admin Console" />

            <div className="space-y-4 max-w-7xl mx-auto">
                {/* Status Tabs + Search */}
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                        {tabs.map((t) => {
                            const active = activeTab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => applyFilters({ tab: t.key })}
                                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 transition cursor-pointer ${
                                        active
                                            ? 'bg-slate-900 text-white shadow-xs'
                                            : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                                    }`}
                                >
                                    <span>{t.label}</span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                                            active ? 'bg-slate-700 text-slate-100' : 'bg-white text-slate-700 border border-slate-200'
                                        }`}
                                    >
                                        {t.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters({ search });
                        }}
                        className="flex items-center gap-2 w-full lg:w-80"
                    >
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search order # or shop..."
                                className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                        </div>
                        <button
                            type="submit"
                            className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                        >
                            Find
                        </button>
                    </form>
                </div>

                {/* Orders Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="py-3.5 px-4">Order #</th>
                                    <th className="py-3.5 px-4">Retailer / Customer</th>
                                    <th className="py-3.5 px-4">Date</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4 text-right">Total</th>
                                    <th className="py-3.5 px-4 text-right">Quick Transition</th>
                                    <th className="py-3.5 px-4 text-right">Inspect</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {(orders?.data || []).length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-slate-400">
                                            No orders match this filter.
                                        </td>
                                    </tr>
                                ) : (
                                    orders.data.map((order) => {
                                        const statusVal = order.status?.value || order.status;
                                        const transition = getNextTransition(statusVal);
                                        const isExpanded = expandedOrderId === order.id;
                                        const buyerName =
                                            order.retailer_profile?.shop_name || order.user?.name || 'Customer';

                                        return (
                                            <React.Fragment key={order.id}>
                                                <tr className="hover:bg-slate-50/70 transition">
                                                    <td className="py-3.5 px-4 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                                                        <div>{order.order_number}</div>
                                                        {order.is_b2b && (
                                                            <span className="inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                                                B2B Khata
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        <div className="font-semibold text-slate-900">{buyerName}</div>
                                                        <div className="text-[11px] text-slate-500">
                                                            {order.retailer_profile ? order.user?.name : order.user?.email}
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                                                        {order.created_at
                                                            ? new Date(order.created_at).toLocaleDateString('en-IN', {
                                                                  day: '2-digit',
                                                                  month: 'short',
                                                                  year: 'numeric',
                                                              })
                                                            : '-'}
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        <span
                                                            className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${getOrderStatusClass(
                                                                statusVal
                                                            )}`}
                                                        >
                                                            {statusVal}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                                                        ₹{formatInr(order.total_amount)}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            {transition ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleTransition(order.id, transition.next)}
                                                                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${transition.tone}`}
                                                                >
                                                                    {transition.next === 'SHIPPED' && <Truck className="w-3.5 h-3.5" />}
                                                                    {transition.next === 'DELIVERED' && (
                                                                        <PackageCheck className="w-3.5 h-3.5" />
                                                                    )}
                                                                    {transition.next === 'CONFIRMED' && (
                                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                                    )}
                                                                    <span>{transition.label}</span>
                                                                </button>
                                                            ) : (
                                                                <span className="text-[11px] font-medium text-slate-400">
                                                                    Completed
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setExpandedOrderId(isExpanded ? null : order.id)
                                                                }
                                                                className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                                            >
                                                                <span>Items ({order.items?.length || 0})</span>
                                                                {isExpanded ? (
                                                                    <ChevronUp className="w-3.5 h-3.5" />
                                                                ) : (
                                                                    <ChevronDown className="w-3.5 h-3.5" />
                                                                )}
                                                            </button>
                                                            <Link
                                                                href={`/admin/orders/${order.id}`}
                                                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                                                                title="Full Order Details"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" />
                                                            </Link>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {isExpanded && (
                                                    <tr className="bg-slate-50/90">
                                                        <td colSpan={7} className="px-6 py-4">
                                                            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                                    <p className="text-xs font-bold text-slate-900">
                                                                        Order Items — {order.order_number}
                                                                    </p>
                                                                    <div className="flex items-center gap-2">
                                                                        {order.retailer_profile_id && (
                                                                            <Link
                                                                                href={`/admin/retailers/${order.retailer_profile_id}`}
                                                                                className="text-xs font-semibold text-emerald-700 hover:underline"
                                                                            >
                                                                                Open Retailer Khata
                                                                            </Link>
                                                                        )}
                                                                        {order.invoice && (
                                                                            <Link
                                                                                href={`/admin/orders/${order.id}/invoice`}
                                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:underline"
                                                                            >
                                                                                <Receipt className="w-3.5 h-3.5" />
                                                                                <span>Invoice</span>
                                                                            </Link>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                <div className="overflow-x-auto">
                                                                    <table className="w-full text-xs">
                                                                        <thead className="text-[11px] uppercase text-slate-500 border-b border-slate-200">
                                                                            <tr>
                                                                                <th className="py-2 text-left">Product</th>
                                                                                <th className="py-2 text-left">Unit</th>
                                                                                <th className="py-2 text-right">Qty</th>
                                                                                <th className="py-2 text-right">Rate</th>
                                                                                <th className="py-2 text-right">Line Total</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-slate-100">
                                                                            {(order.items || []).map((item) => (
                                                                                <tr key={item.id}>
                                                                                    <td className="py-2 font-semibold text-slate-900">
                                                                                        {item.product_name}
                                                                                    </td>
                                                                                    <td className="py-2 text-slate-500">
                                                                                        {item.unit || item.variant_name}
                                                                                    </td>
                                                                                    <td className="py-2 text-right font-bold tabular-nums text-slate-900">
                                                                                        {item.quantity}
                                                                                    </td>
                                                                                    <td className="py-2 text-right tabular-nums text-slate-600">
                                                                                        ₹{formatInr(item.price)}
                                                                                    </td>
                                                                                    <td className="py-2 text-right font-bold tabular-nums text-slate-900">
                                                                                        ₹{formatInr(item.total)}
                                                                                    </td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>

                                                                {order.notes && (
                                                                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                                                                        <span className="font-semibold">Notes:</span> {order.notes}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {orders?.links && orders.links.length > 3 && (
                        <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                            <span className="text-xs text-slate-500 tabular-nums">
                                Showing {orders.from || 0}–{orders.to || 0} of {orders.total || 0} orders
                            </span>
                            <div className="flex flex-wrap gap-1">
                                {orders.links.map((link, idx) => (
                                    <Link
                                        key={idx}
                                        href={link.url || '#'}
                                        preserveScroll
                                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center ${
                                            link.active
                                                ? 'bg-slate-900 text-white'
                                                : link.url
                                                  ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                                  : 'bg-slate-100 text-slate-400 pointer-events-none'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
