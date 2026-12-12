import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout, { useRecordPaymentModal } from '../../../Layouts/AdminLayout';
import { ArrowRight, Banknote, Coins, Plus, Search, ShieldCheck, Store, TrendingDown, Wallet } from 'lucide-react';

function formatInr(value) {
    return Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function BalanceBadge({ retailer }) {
    if (retailer.balance_status === 'DUE') {
        return (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-600 border border-rose-200 tabular-nums">
                ₹{formatInr(retailer.due_amount)} Due
            </span>
        );
    }

    if (retailer.balance_status === 'ADVANCE') {
        return (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-600 border border-emerald-200 tabular-nums">
                ₹{formatInr(retailer.advance_amount)} Advance
            </span>
        );
    }

    return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200 tabular-nums">
            ₹0.00 Settled
        </span>
    );
}

function KycBadge({ status }) {
    const s = String(status || 'PENDING').toUpperCase();
    if (s === 'VERIFIED' || s === 'APPROVED') {
        return (
            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                VERIFIED
            </span>
        );
    }
    if (s === 'REJECTED') {
        return (
            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                REJECTED
            </span>
        );
    }
    return (
        <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            PENDING
        </span>
    );
}

function RetailersIndexContent({ retailers = [], summary = {}, filters = {} }) {
    const { openPaymentModal } = useRecordPaymentModal();
    const [search, setSearch] = useState(filters.search || '');
    const activeFilter = filters.filter || 'all';

    const applyFilter = (overrides = {}) => {
        const nextFilter = overrides.filter !== undefined ? overrides.filter : activeFilter;
        const nextSearch = overrides.search !== undefined ? overrides.search : search;
        const query = {};
        if (nextFilter && nextFilter !== 'all') query.filter = nextFilter;
        if (nextSearch && nextSearch.trim()) query.search = nextSearch.trim();

        router.get('/admin/retailers', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const filterTabs = [
        { key: 'all', label: 'All Retailers' },
        { key: 'due', label: 'With Due' },
        { key: 'advance', label: 'Advance Credit' },
        { key: 'settled', label: 'Settled' },
        { key: 'pending_kyc', label: 'Pending KYC' },
    ];

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Total Market Due
                        </span>
                        <p className="text-xl font-extrabold text-rose-600 tabular-nums mt-1">
                            ₹{formatInr(summary.totalDue)}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                        <TrendingDown className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Advance Credits
                        </span>
                        <p className="text-xl font-extrabold text-emerald-600 tabular-nums mt-1">
                            ₹{formatInr(summary.totalAdvance)}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                        <Wallet className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Retailer Coins
                        </span>
                        <p className="text-xl font-extrabold text-amber-600 tabular-nums mt-1">
                            {Number(summary.totalCoins || 0).toLocaleString('en-IN')}
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-500 flex items-center justify-center">
                        <Coins className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Total Retailers
                        </span>
                        <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">
                            {summary.totalRetailers || 0}{' '}
                            <span className="text-xs font-semibold text-amber-600">
                                ({summary.pendingKyc || 0} pending KYC)
                            </span>
                        </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                        <Store className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Filter Tabs & Search */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                    {filterTabs.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => applyFilter({ filter: t.key })}
                            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
                                activeFilter === t.key
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        applyFilter({ search });
                    }}
                    className="flex items-center gap-2 w-full lg:w-80"
                >
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search shop, owner, phone..."
                            className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                    </div>
                    <button
                        type="submit"
                        className="min-h-[44px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                    >
                        Search
                    </button>
                </form>
            </div>

            {/* Retailers Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="py-3.5 px-4">Shop & Owner</th>
                                <th className="py-3.5 px-4">Phone</th>
                                <th className="py-3.5 px-4">KYC</th>
                                <th className="py-3.5 px-4">Khata Balance</th>
                                <th className="py-3.5 px-4 text-right">Coins</th>
                                <th className="py-3.5 px-4 text-right">MOQ Rules</th>
                                <th className="py-3.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {retailers.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400">
                                        No retailers match your filter.
                                    </td>
                                </tr>
                            ) : (
                                retailers.map((r) => (
                                    <tr key={r.id} className="hover:bg-slate-50/80 transition">
                                        <td className="py-3.5 px-4">
                                            <Link
                                                href={`/admin/retailers/${r.id}`}
                                                className="font-bold text-sm text-slate-900 hover:underline block"
                                            >
                                                {r.shop_name}
                                            </Link>
                                            <span className="text-[11px] text-slate-500">
                                                {r.owner_name} • {r.orders_count} orders
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                                            {r.phone || '-'}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <KycBadge status={r.kyc_status} />
                                        </td>
                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                            <BalanceBadge retailer={r} />
                                        </td>
                                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 font-bold tabular-nums">
                                                <Coins className="w-3 h-3 text-amber-500" />
                                                {Number(r.coin_balance || 0).toLocaleString('en-IN')}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">
                                            {r.moqs_count > 0 ? `${r.moqs_count} custom` : 'Global'}
                                        </td>
                                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => openPaymentModal(r.id)}
                                                    className="min-h-[38px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                                                >
                                                    <Banknote className="w-3.5 h-3.5" />
                                                    <span>Pay</span>
                                                </button>
                                                <Link
                                                    href={`/admin/retailers/${r.id}`}
                                                    className="min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1 transition"
                                                >
                                                    <span>Passbook</span>
                                                    <ArrowRight className="w-3.5 h-3.5" />
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

export default function Index(props) {
    return (
        <AdminLayout
            title="Retailers & Khata Ledger"
            subtitle="Live Due/Advance balances, Khata passbooks & retailer-specific MOQ overrides"
            action={
                <Link
                    href="/admin/review-retailer/create"
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold transition whitespace-nowrap"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Retailer</span>
                </Link>
            }
        >
            <Head title="Retailers & Ledger - Admin Console" />
            <RetailersIndexContent {...props} />
        </AdminLayout>
    );
}
