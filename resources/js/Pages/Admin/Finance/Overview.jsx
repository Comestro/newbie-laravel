import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import SearchBar from '../../../Components/SearchBar';
import FinanceNav from './FinanceNav';
import { balanceMeta, formatInr } from '../../../utils/currency';

export default function Overview({ metrics = {}, transactions, types = [], filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [type, setType] = useState(filters.type || '');
    const [from, setFrom] = useState(filters.from || '');
    const [to, setTo] = useState(filters.to || '');

    const applyFilters = (next = {}) => {
        const params = {
            search: (next.search ?? search) || undefined,
            type: (next.type ?? type) || undefined,
            from: (next.from ?? from) || undefined,
            to: (next.to ?? to) || undefined,
        };
        router.get('/admin/finance', params, { preserveState: true, replace: true });
    };

    const resetFilters = () => {
        setSearch('');
        setType('');
        setFrom('');
        setTo('');
        router.get('/admin/finance', {}, { preserveState: true, replace: true });
    };

    const cards = [
        { label: 'Outstanding Dues', value: formatInr(metrics.outstanding_dues), tone: 'text-rose-600', href: '/admin/finance/dues' },
        { label: 'Advance Balances', value: formatInr(metrics.advance_balances), tone: 'text-emerald-600', href: '/admin/finance/advances' },
    ];

    const rows = transactions?.data || [];

    return (
        <AdminLayout title="Accounts & Finance" subtitle="Centralized customer & retailer financial ledger overview">
            <Head title="Accounts & Finance - Admin" />
            <FinanceNav />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                {cards.map((c) => (
                    <Link
                        key={c.label}
                        href={c.href}
                        className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-purple-300 transition block"
                    >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{c.label}</p>
                        <p className={`text-2xl font-black mt-1.5 tabular-nums ${c.tone}`}>{c.value}</p>
                    </Link>
                ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-4 flex flex-wrap items-center gap-3 shadow-xs">
                <SearchBar
                    value={search}
                    onChange={setSearch}
                    onSearch={(val) => applyFilters({ search: val })}
                    onClear={() => applyFilters({ search: '' })}
                    placeholder="Search user name, email, or description..."
                    className="flex-1 min-w-[220px]"
                    size="md"
                />
                <select
                    value={type}
                    onChange={(e) => {
                        const val = e.target.value;
                        setType(val);
                        applyFilters({ type: val });
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                    <option value="">All Types</option>
                    {types.map((t) => (
                        <option key={t} value={t}>
                            {String(t).replaceAll('_', ' ')}
                        </option>
                    ))}
                </select>
                <input
                    type="date"
                    value={from}
                    max={to || undefined}
                    title="From Date"
                    onChange={(e) => {
                        const val = e.target.value;
                        setFrom(val);
                        if (val && to && val > to) {
                            setTo(val);
                            applyFilters({ from: val, to: val });
                        } else {
                            applyFilters({ from: val });
                        }
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                    type="date"
                    value={to}
                    min={from || undefined}
                    title="To Date"
                    onChange={(e) => {
                        const val = e.target.value;
                        setTo(val);
                        if (val && from && val < from) {
                            setFrom(val);
                            applyFilters({ from: val, to: val });
                        } else {
                            applyFilters({ to: val });
                        }
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                {(search || type || from || to) && (
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                        Reset
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                            <tr>
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">User</th>
                                <th className="py-3 px-4">Type</th>
                                <th className="py-3 px-4">Particulars / Ref</th>
                                <th className="py-3 px-4 text-right">Debit</th>
                                <th className="py-3 px-4 text-right">Credit</th>
                                <th className="py-3 px-4 text-right">Balance</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-10 text-center text-slate-400">
                                        No financial transactions found.
                                    </td>
                                </tr>
                            ) : (
                                rows.map((tx) => {
                                    const bm = balanceMeta(tx.balance_after);
                                    return (
                                        <tr key={tx.id} className="hover:bg-slate-50/70">
                                            <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                                                {new Date(tx.created_at).toLocaleString('en-IN', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                })}
                                            </td>
                                            <td className="py-3 px-4">
                                                <Link href={`/admin/finance/accounts/${tx.user_id}`} className="font-bold text-slate-800 hover:text-purple-600">
                                                    {tx.user?.name || `User #${tx.user_id}`}
                                                </Link>
                                                <span className="ml-1.5 text-[10px] text-slate-400">{tx.user?.role}</span>
                                            </td>
                                            <td className="py-3 px-4 whitespace-nowrap">
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                                                    {String(tx.type).replaceAll('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-slate-700">
                                                <div>{tx.description || '—'}</div>
                                                <div className="flex flex-wrap gap-2 mt-0.5 text-[11px]">
                                                    {tx.order && (
                                                        <Link href={`/admin/orders/${tx.order.id}`} className="text-purple-600 hover:underline font-medium">
                                                            Order #{tx.order.order_number}
                                                        </Link>
                                                    )}
                                                    {tx.payment?.receipt_number && (
                                                        <Link href={`/admin/finance/receipts/${tx.payment.id}`} className="text-emerald-600 hover:underline font-medium">
                                                            {tx.payment.receipt_number}
                                                        </Link>
                                                    )}
                                                    {tx.refund?.refund_number && (
                                                        <span className="text-amber-700 font-medium">{tx.refund.refund_number}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-right text-rose-600 font-semibold tabular-nums whitespace-nowrap">
                                                {Number(tx.debit) > 0 ? formatInr(tx.debit) : '—'}
                                            </td>
                                            <td className="py-3 px-4 text-right text-emerald-600 font-semibold tabular-nums whitespace-nowrap">
                                                {Number(tx.credit) > 0 ? formatInr(tx.credit) : '—'}
                                            </td>
                                            <td className={`py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap ${bm.textClass}`}>
                                                {bm.formatted}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {transactions?.links && transactions.links.length > 3 && (
                    <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] text-slate-500">
                            Showing {transactions.from || 0}–{transactions.to || 0} of {transactions.total || 0}
                        </p>
                        <div className="flex flex-wrap gap-1">
                            {transactions.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    preserveState
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                                        link.active
                                            ? 'bg-purple-600 text-white'
                                            : link.url
                                            ? 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                                            : 'text-slate-300 pointer-events-none'
                                    }`}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
