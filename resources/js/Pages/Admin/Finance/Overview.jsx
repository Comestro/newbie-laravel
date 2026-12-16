import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import FinanceNav from './FinanceNav';
import { balanceMeta, formatInr } from '../../../utils/currency';

export default function Overview({ metrics = {}, recentTransactions = [] }) {
    const cards = [
        { label: 'Confirmed Sales', value: formatInr(metrics.confirmed_sales), tone: 'text-slate-900' },
        { label: 'Payment Collections', value: formatInr(metrics.payment_collections), tone: 'text-emerald-700' },
        { label: "Today's Collections", value: formatInr(metrics.today_collections), tone: 'text-purple-700' },
        { label: 'Net Collections', value: formatInr(metrics.net_collections), tone: 'text-emerald-700' },
        { label: 'Outstanding Dues', value: formatInr(metrics.outstanding_dues), tone: 'text-rose-600' },
        { label: 'Advance Balances', value: formatInr(metrics.advance_balances), tone: 'text-emerald-600' },
        { label: 'Completed Refunds', value: formatInr(metrics.completed_refunds), tone: 'text-amber-700' },
        { label: 'Pending Order Value', value: formatInr(metrics.pending_order_value), tone: 'text-slate-600' },
    ];

    return (
        <AdminLayout title="Accounts & Finance" subtitle="Centralized customer & retailer financial ledger overview">
            <Head title="Accounts & Finance - Admin" />
            <FinanceNav />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {cards.map((c) => (
                    <div key={c.label} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{c.label}</p>
                        <p className={`text-xl font-black mt-1.5 tabular-nums ${c.tone}`}>{c.value}</p>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                    <p className="text-xs font-bold text-slate-500">B2C Customer Confirmed Sales</p>
                    <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{formatInr(metrics.customer_sales)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                    <p className="text-xs font-bold text-slate-500">B2B Retailer Confirmed Sales</p>
                    <p className="text-2xl font-black text-purple-700 mt-1 tabular-nums">{formatInr(metrics.retailer_sales)}</p>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Recent Ledger Transactions</h3>
                    <Link href="/admin/finance/transactions" className="text-xs font-bold text-purple-600 hover:underline">
                        View All →
                    </Link>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                            <tr>
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">Account</th>
                                <th className="py-3 px-4">Particulars</th>
                                <th className="py-3 px-4 text-right">Debit</th>
                                <th className="py-3 px-4 text-right">Credit</th>
                                <th className="py-3 px-4 text-right">Balance</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {recentTransactions.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-8 text-center text-slate-400">No financial transactions yet.</td>
                                </tr>
                            ) : (
                                recentTransactions.map((tx) => {
                                    const bm = balanceMeta(tx.balance_after);
                                    return (
                                        <tr key={tx.id} className="hover:bg-slate-50/70">
                                            <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                                                {new Date(tx.created_at).toLocaleDateString('en-IN')}
                                            </td>
                                            <td className="py-3 px-4">
                                                <Link href={`/admin/finance/accounts/${tx.user_id}`} className="font-bold text-slate-800 hover:text-purple-600">
                                                    {tx.user?.name || `User #${tx.user_id}`}
                                                </Link>
                                                <span className="ml-1.5 text-[10px] text-slate-400">{tx.user?.role}</span>
                                            </td>
                                            <td className="py-3 px-4 text-slate-700">{tx.description || tx.type}</td>
                                            <td className="py-3 px-4 text-right text-rose-600 font-semibold tabular-nums">
                                                {Number(tx.debit) > 0 ? formatInr(tx.debit) : '—'}
                                            </td>
                                            <td className="py-3 px-4 text-right text-emerald-600 font-semibold tabular-nums">
                                                {Number(tx.credit) > 0 ? formatInr(tx.credit) : '—'}
                                            </td>
                                            <td className={`py-3 px-4 text-right font-bold tabular-nums ${bm.textClass}`}>
                                                {bm.formatted}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AdminLayout>
    );
}
