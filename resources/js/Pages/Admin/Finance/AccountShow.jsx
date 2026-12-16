import React from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import FinanceNav from './FinanceNav';
import { balanceMeta, formatInr } from '../../../utils/currency';

export default function AccountShow({
    accountUser = {},
    summary = {},
    transactions = {},
    confirmedOrders = [],
    pendingOrders = [],
    payments = [],
    refunds = [],
}) {
    const bm = balanceMeta(summary.current_balance);
    const txRows = transactions?.data || [];

    const adjForm = useForm({
        type: 'CREDIT_ADJUSTMENT',
        amount: '',
        description: '',
    });

    const handleAdjust = (e) => {
        e.preventDefault();
        adjForm.post(`/admin/finance/accounts/${accountUser.id}/adjust`, {
            preserveScroll: true,
            onSuccess: () => adjForm.reset('amount', 'description'),
        });
    };

    return (
        <AdminLayout
            title={`${accountUser.name} — Financial Account`}
            subtitle={`${accountUser.role}${accountUser.shop_name ? ` • ${accountUser.shop_name}` : ''} • ${accountUser.phone || accountUser.email}`}
        >
            <Head title={`${accountUser.name} Account - Finance`} />
            <FinanceNav
                rightAction={(
                    <Link
                        href={`/admin/finance/accounts/${accountUser.id}/statement`}
                        className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Statement
                    </Link>
                )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Current Balance</p>
                    <p className={`text-2xl font-black mt-1 tabular-nums ${bm.textClass}`}>{bm.formatted}</p>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${bm.badgeClass}`}>
                        {bm.label}
                    </span>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Confirmed Purchases</p>
                    <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">{formatInr(summary.total_purchases)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Total Payments</p>
                    <p className="text-2xl font-black text-emerald-700 mt-1 tabular-nums">{formatInr(summary.total_payments)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Refunds Issued</p>
                    <p className="text-2xl font-black text-amber-700 mt-1 tabular-nums">{formatInr(summary.total_refunds)}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                {/* Ledger Table */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-slate-100">
                        <h3 className="text-sm font-bold text-slate-900">Ledger Transactions</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                                <tr>
                                    <th className="py-2.5 px-4">Date</th>
                                    <th className="py-2.5 px-4">Particulars</th>
                                    <th className="py-2.5 px-4 text-right">Debit</th>
                                    <th className="py-2.5 px-4 text-right">Credit</th>
                                    <th className="py-2.5 px-4 text-right">Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {txRows.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-6 text-center text-slate-400">No transactions yet.</td>
                                    </tr>
                                ) : (
                                    txRows.map((tx) => {
                                        const rowMeta = balanceMeta(tx.balance_after);
                                        return (
                                            <tr key={tx.id}>
                                                <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                                                    {new Date(tx.created_at).toLocaleDateString('en-IN')}
                                                </td>
                                                <td className="py-2.5 px-4">
                                                    <p className="font-semibold text-slate-800">{tx.description || tx.type}</p>
                                                    <p className="text-[10px] text-slate-400">{tx.type}</p>
                                                </td>
                                                <td className="py-2.5 px-4 text-right text-rose-600 tabular-nums">
                                                    {Number(tx.debit) > 0 ? formatInr(tx.debit) : '—'}
                                                </td>
                                                <td className="py-2.5 px-4 text-right text-emerald-600 tabular-nums">
                                                    {Number(tx.credit) > 0 ? formatInr(tx.credit) : '—'}
                                                </td>
                                                <td className={`py-2.5 px-4 text-right font-bold tabular-nums ${rowMeta.textClass}`}>
                                                    {rowMeta.formatted}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Manual Adjustment Form */}
                <form onSubmit={handleAdjust} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3 h-fit">
                    <h3 className="text-sm font-bold text-slate-900">Post Ledger Adjustment</h3>
                    <p className="text-[11px] text-slate-500">Creates an immutable audit-logged debit or credit adjustment.</p>
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Type</label>
                        <select
                            value={adjForm.data.type}
                            onChange={(e) => adjForm.setData('type', e.target.value)}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        >
                            <option value="CREDIT_ADJUSTMENT">Credit Adjustment (+)</option>
                            <option value="DEBIT_ADJUSTMENT">Debit Adjustment (-)</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Amount (₹)</label>
                        <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={adjForm.data.amount}
                            onChange={(e) => adjForm.setData('amount', e.target.value)}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        {adjForm.errors.amount && <p className="text-[11px] text-rose-600 mt-1">{adjForm.errors.amount}</p>}
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Reason / Description</label>
                        <textarea
                            rows={2}
                            value={adjForm.data.description}
                            onChange={(e) => adjForm.setData('description', e.target.value)}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        {adjForm.errors.description && <p className="text-[11px] text-rose-600 mt-1">{adjForm.errors.description}</p>}
                    </div>
                    <button
                        type="submit"
                        disabled={adjForm.processing}
                        className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                        {adjForm.processing ? 'Posting...' : 'Post Adjustment'}
                    </button>
                </form>
            </div>

            {/* Payments & Orders */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">Payments ({payments.length})</h3>
                    <div className="divide-y divide-slate-100 text-xs">
                        {payments.map((p) => (
                            <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                                <div>
                                    <p className="font-bold text-slate-800">{formatInr(p.amount)} • {p.method} ({p.status})</p>
                                    <p className="text-[11px] text-slate-400">
                                        {p.receipt_number || 'Pending Receipt'}
                                        {p.transaction_reference ? ` • Ref: ${p.transaction_reference}` : ''}
                                    </p>
                                    {p.notes && (
                                        <p className="text-[11px] text-slate-600 mt-0.5">{p.notes}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    {p.status === 'PENDING' && (
                                        <button
                                            type="button"
                                            onClick={() => router.post(`/admin/finance/payments/${p.id}/confirm`)}
                                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                                        >
                                            Confirm
                                        </button>
                                    )}
                                    {p.receipt_number && (
                                        <Link href={`/admin/finance/receipts/${p.id}`} className="px-2.5 py-1 rounded-lg bg-slate-100 font-semibold">
                                            Receipt
                                        </Link>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                        Orders ({confirmedOrders.length} Confirmed / {pendingOrders.length} Pending)
                    </h3>
                    <div className="divide-y divide-slate-100 text-xs">
                        {[...pendingOrders, ...confirmedOrders].slice(0, 12).map((o) => (
                            <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                                <div>
                                    <Link href={`/admin/orders/${o.id}`} className="font-bold text-purple-600 hover:underline">
                                        #{o.order_number}
                                    </Link>
                                    <span className="ml-2 text-slate-500">{o.status} • {o.payment_status}</span>
                                </div>
                                <span className="font-bold tabular-nums">{formatInr(o.total_amount)}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
