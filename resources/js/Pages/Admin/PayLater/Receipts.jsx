import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import SearchBar from '@/Components/SearchBar';
import PayLaterNav from './PayLaterNav';
import { formatInr } from '@/utils/currency';
import { FileText, Printer } from 'lucide-react';

export default function Receipts({ receipts, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');

    const applySearch = (val) => {
        router.get('/admin/pay-later/receipts', { search: val || undefined }, { preserveState: true, replace: true });
    };

    const rows = receipts?.data || [];

    return (
        <AdminLayout title="Pay Later Receipts" subtitle="Confirmed Pay Later repayments and printable receipts">
            <Head title="Receipts — Pay Later" />
            <PayLaterNav />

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
                    href="/admin/pay-later/receive-payment"
                    className="px-4 py-2 bg-purple-600 text-white text-xs font-semibold rounded-xl hover:bg-purple-700 whitespace-nowrap"
                >
                    + Receive Payment
                </Link>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                <th className="py-2.5 px-4">Receipt #</th>
                                <th className="py-2.5 px-4">Date</th>
                                <th className="py-2.5 px-4">User</th>
                                <th className="py-2.5 px-4">Method</th>
                                <th className="py-2.5 px-4">Ref / Recorded By</th>
                                <th className="py-2.5 px-4 text-right">Amount</th>
                                <th className="py-2.5 px-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-10 text-center text-slate-400">
                                        No Pay Later receipts generated yet.
                                    </td>
                                </tr>
                            ) : rows.map((p) => (
                                <tr key={p.id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-4 font-semibold text-purple-700 whitespace-nowrap">
                                        <Link href={`/admin/pay-later/receipts/${p.id}`} className="inline-flex items-center gap-1 hover:underline">
                                            <FileText className="w-3.5 h-3.5" />
                                            {p.receipt_number}
                                        </Link>
                                    </td>
                                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                                        {p.paid_at ? new Date(p.paid_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                                    </td>
                                    <td className="py-2.5 px-4">
                                        {p.user ? (
                                            <Link href={`/admin/pay-later/users/${p.user.id}`} className="font-semibold text-slate-800 hover:text-purple-600">
                                                {p.user.name}
                                                <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">{p.user.role}</span>
                                            </Link>
                                        ) : '—'}
                                    </td>
                                    <td className="py-2.5 px-4 font-medium text-slate-700">{p.method}</td>
                                    <td className="py-2.5 px-4 text-slate-500">
                                        <div>{p.transaction_reference || p.gateway_payment_id || '—'}</div>
                                        {p.recorded_by?.name && <div className="text-[11px]">By {p.recorded_by.name}</div>}
                                    </td>
                                    <td className="py-2.5 px-4 text-right font-bold text-emerald-600 whitespace-nowrap">
                                        {formatInr(p.amount)}
                                    </td>
                                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                        <Link
                                            href={`/admin/pay-later/receipts/${p.id}`}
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
            </div>
        </AdminLayout>
    );
}
