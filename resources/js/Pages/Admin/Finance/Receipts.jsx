import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import SearchBar from '@/Components/SearchBar';
import FinanceNav from './FinanceNav';
import { formatInr } from '@/utils/currency';
import { FileText, Printer } from 'lucide-react';

export default function Receipts({ receipts, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');

    const applySearch = (val) => {
        router.get('/admin/finance/receipts', { search: val || undefined }, { preserveState: true, replace: true });
    };

    const rows = receipts?.data || [];

    return (
        <AdminLayout title="Payment Receipts" subtitle="Confirmed monetary collections and printable receipts">
            <Head title="Payment Receipts — Accounts & Finance" />
            <FinanceNav />

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <SearchBar
                    value={search}
                    onChange={setSearch}
                    onSearch={applySearch}
                    onClear={() => applySearch('')}
                    placeholder="Search receipt number or user name..."
                    className="flex-1 min-w-[220px]"
                    size="md"
                />
                <Link
                    href="/admin/finance/receive-payment"
                    className="px-4 py-2 bg-purple-600 text-white text-xs font-semibold rounded-xl hover:bg-purple-700 whitespace-nowrap"
                >
                    + Receive Payment
                </Link>
            </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">Receipt #</th>
                                    <th className="py-2.5 px-3">Date</th>
                                    <th className="py-2.5 px-3">User</th>
                                    <th className="py-2.5 px-3">Method & Scope</th>
                                    <th className="py-2.5 px-3">Ref / Recorded By</th>
                                    <th className="py-2.5 px-3 text-right">Amount</th>
                                    <th className="py-2.5 px-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-slate-400">
                                            No payment receipts generated yet.
                                        </td>
                                    </tr>
                                ) : rows.map((p) => (
                                    <tr key={p.id} className="hover:bg-slate-50/70">
                                        <td className="py-2.5 px-3 font-semibold text-purple-700 whitespace-nowrap">
                                            <Link href={`/admin/finance/receipts/${p.id}`} className="inline-flex items-center gap-1 hover:underline">
                                                <FileText className="w-3.5 h-3.5" />
                                                {p.receipt_number}
                                            </Link>
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                                            {p.paid_at ? new Date(p.paid_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            {p.user ? (
                                                <Link href={`/admin/finance/accounts/${p.user.id}`} className="font-semibold text-slate-800 hover:text-purple-600">
                                                    {p.user.name}
                                                    <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">{p.user.role}</span>
                                                </Link>
                                            ) : '—'}
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <span className="font-medium text-slate-700">{p.method}</span>
                                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{p.payment_scope || 'ACCOUNT'}</span>
                                            {p.order && (
                                                <div className="text-[11px] text-slate-500">Order #{p.order.order_number}</div>
                                            )}
                                        </td>
                                        <td className="py-2.5 px-3 text-slate-500">
                                            <div>{p.transaction_reference || p.gateway_payment_id || '—'}</div>
                                            {p.recorded_by?.name && <div className="text-[11px]">By {p.recorded_by.name}</div>}
                                        </td>
                                        <td className="py-2.5 px-3 text-right font-bold text-emerald-600 whitespace-nowrap">
                                            {formatInr(p.amount)}
                                        </td>
                                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                            <Link
                                                href={`/admin/finance/receipts/${p.id}`}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded-md text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                            >
                                                <Printer className="w-3 h-3" /> View
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {receipts?.links && receipts.links.length > 3 && (
                        <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap gap-1 justify-end">
                            {receipts.links.map((link, idx) => (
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
        </AdminLayout>
    );
}
