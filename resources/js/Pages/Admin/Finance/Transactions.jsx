import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import FinanceNav from './FinanceNav';
import { formatInr, balanceMeta } from '@/utils/currency';
import { Search, Filter } from 'lucide-react';

export default function Transactions({ transactions, types = [], filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [type, setType] = useState(filters.type || '');
    const [from, setFrom] = useState(filters.from || '');
    const [to, setTo] = useState(filters.to || '');

    const applyFilters = (e) => {
        e.preventDefault();
        router.get('/admin/finance/transactions', {
            search: search || undefined,
            type: type || undefined,
            from: from || undefined,
            to: to || undefined,
        }, { preserveState: true, replace: true });
    };

    const resetFilters = () => {
        setSearch('');
        setType('');
        setFrom('');
        setTo('');
        router.get('/admin/finance/transactions', {}, { replace: true });
    };

    const rows = transactions?.data || [];

    return (
        <AdminLayout>
            <Head title="Account Transactions — Accounts & Finance" />
            <div className="max-w-7xl mx-auto">
                <div className="mb-4">
                    <h1 className="text-xl font-bold text-slate-900">Account Transactions</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Immutable financial ledger entries across all customers and retailers</p>
                </div>

                <FinanceNav />

                <form onSubmit={applyFilters} className="bg-white border border-slate-200 rounded-xl p-3.5 mb-4 flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[180px]">
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Search</label>
                        <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="User name, email, or description..."
                                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                            />
                        </div>
                    </div>
                    <div className="w-44">
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                        >
                            <option value="">All Types</option>
                            {types.map((t) => (
                                <option key={t} value={t}>{t.replaceAll('_', ' ')}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">From</label>
                        <input
                            type="date"
                            value={from}
                            onChange={(e) => setFrom(e.target.value)}
                            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">To</label>
                        <input
                            type="date"
                            value={to}
                            onChange={(e) => setTo(e.target.value)}
                            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                    </div>
                    <div className="flex gap-2">
                        <button type="submit" className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white text-xs font-semibold rounded-lg hover:bg-purple-700">
                            <Filter className="w-3.5 h-3.5" /> Filter
                        </button>
                        <button type="button" onClick={resetFilters} className="px-3 py-1.5 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg hover:bg-slate-50">
                            Reset
                        </button>
                    </div>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Date</th>
                                    <th className="py-2.5 px-3">User</th>
                                    <th className="py-2.5 px-3">Type</th>
                                    <th className="py-2.5 px-3">Particulars / Ref</th>
                                    <th className="py-2.5 px-3 text-right">Debit</th>
                                    <th className="py-2.5 px-3 text-right">Credit</th>
                                    <th className="py-2.5 px-3 text-right">Balance After</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-slate-400">
                                            No ledger transactions found.
                                        </td>
                                    </tr>
                                ) : rows.map((tx) => {
                                    const balMeta = balanceMeta(tx.balance_after);
                                    return (
                                        <tr key={tx.id} className="hover:bg-slate-50/70">
                                            <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                                {new Date(tx.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                {tx.user ? (
                                                    <Link href={`/admin/finance/accounts/${tx.user.id}`} className="font-semibold text-slate-800 hover:text-purple-600">
                                                        {tx.user.name}
                                                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                                            {tx.user.role}
                                                        </span>
                                                    </Link>
                                                ) : '—'}
                                            </td>
                                            <td className="py-2.5 px-3 whitespace-nowrap">
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                                                    {String(tx.type).replaceAll('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-600 max-w-xs">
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
                                            <td className="py-2.5 px-3 text-right font-semibold text-rose-600 whitespace-nowrap">
                                                {Number(tx.debit) > 0 ? formatInr(tx.debit) : '—'}
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 whitespace-nowrap">
                                                {Number(tx.credit) > 0 ? formatInr(tx.credit) : '—'}
                                            </td>
                                            <td className={`py-2.5 px-3 text-right font-bold whitespace-nowrap ${balMeta.textClass}`}>
                                                {balMeta.formatted}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {transactions?.links && transactions.links.length > 3 && (
                        <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap gap-1 justify-end">
                            {transactions.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    preserveState
                                    className={`px-2.5 py-1 rounded text-xs font-medium ${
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
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
