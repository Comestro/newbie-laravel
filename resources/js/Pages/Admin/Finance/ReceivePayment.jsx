import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import FinanceNav from './FinanceNav';
import { balanceMeta } from '../../../utils/currency';

export default function ReceivePayment({ users = [], selectedUserId = null, paymentMethods = [] }) {
    const { data, setData, post, processing, errors } = useForm({
        user_id: selectedUserId ? String(selectedUserId) : '',
        amount: '',
        method: paymentMethods[0] || 'CASH',
        transaction_reference: '',
        notes: '',
        confirm_immediately: true,
    });

    const selectedUser = users.find((u) => String(u.id) === String(data.user_id));
    const currentBal = Number(selectedUser?.current_balance || 0);
    const payAmt = Number(data.amount || 0);
    const projectedBal = currentBal + (Number.isFinite(payAmt) ? payAmt : 0);
    const curMeta = balanceMeta(currentBal);
    const projMeta = balanceMeta(projectedBal);

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/admin/finance/payments');
    };

    return (
        <AdminLayout title="Receive Payment" subtitle="Record an offline or account payment from a customer or retailer">
            <Head title="Receive Payment - Finance" />
            <FinanceNav />

            <form onSubmit={handleSubmit} className="max-w-xl bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <div>
                    <label className="text-xs font-semibold text-slate-700">Customer / Retailer</label>
                    <select
                        value={data.user_id}
                        onChange={(e) => setData('user_id', e.target.value)}
                        className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        required
                    >
                        <option value="">Select user...</option>
                        {users.map((u) => (
                            <option key={u.id} value={u.id}>
                                {u.name} ({u.role}{u.shop_name ? ` • ${u.shop_name}` : ''}) — Bal: {balanceMeta(u.current_balance).formatted}
                            </option>
                        ))}
                    </select>
                    {errors.user_id && <p className="text-xs text-rose-600 mt-1">{errors.user_id}</p>}
                </div>

                {selectedUser && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs space-y-1">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Current Balance</span>
                            <span className={`font-bold ${curMeta.textClass}`}>{curMeta.formatted}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Payment Amount</span>
                            <span className="font-bold text-emerald-700">+₹{payAmt.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-1 font-bold">
                            <span>Balance After Payment</span>
                            <span className={projMeta.textClass}>{projMeta.formatted}</span>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Amount (₹)</label>
                        <input
                            type="number"
                            min="1"
                            step="0.01"
                            value={data.amount}
                            onChange={(e) => setData('amount', e.target.value)}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold"
                            required
                        />
                        {errors.amount && <p className="text-xs text-rose-600 mt-1">{errors.amount}</p>}
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Payment Method</label>
                        <select
                            value={data.method}
                            onChange={(e) => {
                                const m = e.target.value;
                                setData((prev) => ({
                                    ...prev,
                                    method: m,
                                    confirm_immediately: m !== 'CHEQUE',
                                }));
                            }}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        >
                            {paymentMethods.map((m) => (
                                <option key={m} value={m}>{m}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {data.method === 'CHEQUE' && (
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                            type="checkbox"
                            checked={data.confirm_immediately}
                            onChange={(e) => setData('confirm_immediately', e.target.checked)}
                        />
                        <span>Cheque already cleared (uncheck to record as Pending until cleared)</span>
                    </label>
                )}

                <div>
                    <label className="text-xs font-semibold text-slate-700">Transaction Reference (UTR / Cheque #)</label>
                    <input
                        type="text"
                        value={data.transaction_reference}
                        onChange={(e) => setData('transaction_reference', e.target.value)}
                        className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                </div>

                <div>
                    <label className="text-xs font-semibold text-slate-700">Notes</label>
                    <textarea
                        rows={2}
                        value={data.notes}
                        onChange={(e) => setData('notes', e.target.value)}
                        className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                    {processing ? 'Recording...' : 'Record Payment'}
                </button>
            </form>
        </AdminLayout>
    );
}
