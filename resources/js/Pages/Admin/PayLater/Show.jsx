import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Eye } from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';
import PaymentDetailModal from '../../../Components/Finance/PaymentDetailModal';
import PayLaterNav from './PayLaterNav';
import { formatInr } from '../../../utils/currency';

export default function Show({
    accountUser = {},
    summary = {},
    orders = [],
    payments = [],
    transactions = {},
}) {
    const [selectedPayment, setSelectedPayment] = useState(null);
    const settingsForm = useForm({
        pay_later_enabled: Boolean(summary.pay_later_enabled),
        credit_limit: String(summary.credit_limit ?? 0),
    });

    const saveSettings = (e) => {
        e.preventDefault();
        settingsForm.post(`/admin/pay-later/users/${accountUser.id}/settings`, {
            preserveScroll: true,
        });
    };

    const txRows = transactions?.data || [];

    return (
        <AdminLayout
            title={`${accountUser.name} — Pay Later`}
            subtitle={`${accountUser.role}${accountUser.shop_name ? ` • ${accountUser.shop_name}` : ''} • ${accountUser.phone || accountUser.email}`}
        >
            <Head title={`${accountUser.name} Pay Later - Admin`} />
            <PayLaterNav
                rightAction={(
                    <Link
                        href={`/admin/pay-later/receive-payment?user_id=${accountUser.id}`}
                        className="px-3.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold"
                    >
                        Receive Payment
                    </Link>
                )}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Credit Limit</p>
                    <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">{formatInr(summary.credit_limit)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Outstanding Dues</p>
                    <p className={`text-xl font-black mt-1 tabular-nums ${summary.outstanding_due > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                        {formatInr(summary.outstanding_due)}
                    </p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Available Credit</p>
                    <p className="text-xl font-black text-purple-700 mt-1 tabular-nums">{formatInr(summary.available_credit)}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                <form onSubmit={saveSettings} noValidate className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4 h-fit">
                    <h3 className="text-sm font-bold text-slate-900">Pay Later Settings</h3>
                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                        <span className="text-xs font-semibold text-slate-800">Enable Pay Later</span>
                        <input
                            type="checkbox"
                            checked={settingsForm.data.pay_later_enabled}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                settingsForm.setData((prev) => ({
                                    ...prev,
                                    pay_later_enabled: checked,
                                    credit_limit: checked && Number(prev.credit_limit || 0) <= 0 ? '1000' : prev.credit_limit,
                                }));
                            }}
                            className="rounded border-slate-300 text-purple-600"
                        />
                    </label>
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Credit Limit (₹)</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={settingsForm.data.credit_limit}
                            onChange={(e) => settingsForm.setData('credit_limit', e.target.value)}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                        />
                        {settingsForm.errors.credit_limit && (
                            <p className="text-xs text-rose-600 mt-1">{settingsForm.errors.credit_limit}</p>
                        )}
                    </div>
                    <button
                        type="submit"
                        disabled={settingsForm.processing}
                        className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                        {settingsForm.processing ? 'Saving...' : 'Save Settings'}
                    </button>
                </form>

                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-slate-100">
                        <h3 className="text-sm font-bold text-slate-900">Pay Later Transactions</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                                <tr>
                                    <th className="py-2.5 px-4">Date</th>
                                    <th className="py-2.5 px-4">Particulars</th>
                                    <th className="py-2.5 px-4 text-right">Amount</th>
                                    <th className="py-2.5 px-4 text-right">Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {txRows.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-8 text-center text-slate-400">No Pay Later transactions yet.</td>
                                    </tr>
                                ) : (
                                    txRows.map((tx) => {
                                        const isDebit = ['PURCHASE', 'REFUND', 'PAYMENT_REVERSAL', 'DEBIT_ADJUSTMENT'].includes(tx.type);
                                        return (
                                            <tr key={tx.id}>
                                                <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                                                    {new Date(tx.created_at).toLocaleDateString('en-IN')}
                                                </td>
                                                <td className="py-2.5 px-4">
                                                    <p className="font-medium text-slate-800">{tx.description || tx.type}</p>
                                                    <p className="text-[10px] text-slate-400">{tx.type}</p>
                                                </td>
                                                <td className={`py-2.5 px-4 text-right font-semibold tabular-nums ${isDebit ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                    {isDebit ? '-' : '+'}{formatInr(tx.amount)}
                                                </td>
                                                <td className={`py-2.5 px-4 text-right font-bold tabular-nums ${Number(tx.balance_after) < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                                                    {formatInr(tx.balance_after, true)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">Repayment History ({payments.length})</h3>
                    <div className="divide-y divide-slate-100 text-xs">
                        {payments.length === 0 ? (
                            <p className="py-6 text-center text-slate-400">No repayments yet.</p>
                        ) : (
                            payments.map((p) => (
                                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                                    <div>
                                        <p className="font-bold text-slate-800">{formatInr(p.amount)} • {p.method} ({p.status})</p>
                                        <p className="text-[11px] text-slate-400">
                                            {p.receipt_number || 'Pending'}
                                            {p.transaction_reference ? ` • Ref: ${p.transaction_reference}` : ''}
                                        </p>
                                        {p.notes && <p className="text-[11px] text-slate-600 mt-0.5">{p.notes}</p>}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {p.status === 'PENDING' && (
                                            <button
                                                type="button"
                                                onClick={() => router.post(`/admin/pay-later/payments/${p.id}/confirm`)}
                                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                                            >
                                                Confirm
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => setSelectedPayment(p)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                                        >
                                            <Eye className="w-3 h-3" /> View Detail
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">Pay Later Orders ({orders.length})</h3>
                    <div className="divide-y divide-slate-100 text-xs">
                        {orders.length === 0 ? (
                            <p className="py-6 text-center text-slate-400">No Pay Later orders yet.</p>
                        ) : (
                            orders.map((o) => (
                                <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                                    <div>
                                        <Link href={`/admin/orders/${o.id}`} className="font-bold text-purple-600 hover:underline">
                                            #{o.order_number}
                                        </Link>
                                        <span className="ml-2 text-slate-500">{o.status} • {o.payment_status}</span>
                                    </div>
                                    <span className="font-bold tabular-nums">{formatInr(o.total_amount)}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            <PaymentDetailModal payment={selectedPayment} onClose={() => setSelectedPayment(null)} />
        </AdminLayout>
    );
}
