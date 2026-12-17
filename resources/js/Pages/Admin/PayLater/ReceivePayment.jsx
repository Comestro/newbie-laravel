import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import UserSearchSelect from '../../../Components/Finance/UserSearchSelect';
import PayLaterNav from './PayLaterNav';
import { formatInr } from '../../../utils/currency';

export default function ReceivePayment({ users = [], selectedUserId = null, paymentMethods = [] }) {
    const [clientErrors, setClientErrors] = useState({});
    const [idempotencyKey] = useState(() =>
        typeof crypto !== 'undefined' && crypto.randomUUID
            ? `pl_offline:${crypto.randomUUID()}`
            : `pl_offline:${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    );
    const { data, setData, post, processing, errors } = useForm({
        user_id: selectedUserId ? String(selectedUserId) : '',
        amount: '',
        method: paymentMethods[0] || 'CASH',
        transaction_reference: '',
        notes: '',
        confirm_immediately: true,
        idempotency_key: idempotencyKey,
    });

    const selectedUser = users.find((u) => String(u.id) === String(data.user_id));
    const currentBal = Number(selectedUser?.current_balance || 0);
    const creditLimit = Number(selectedUser?.credit_limit || 0);
    const currentDue = Math.max(0, -currentBal);
    const payAmt = Number(data.amount || 0);
    const validPayAmt = Number.isFinite(payAmt) && payAmt > 0 ? payAmt : 0;
    const projectedBal = currentBal + validPayAmt;
    const projectedDue = Math.max(0, -projectedBal);
    const projectedAvail = selectedUser?.pay_later_enabled
        ? Math.max(0, creditLimit + projectedBal)
        : 0;

    const handleSubmit = (e) => {
        e.preventDefault();
        const nextErrors = {};
        if (!data.user_id) nextErrors.user_id = 'Please select a customer or retailer.';
        if (!data.amount || Number(data.amount) < 1) nextErrors.amount = 'Please enter an amount of at least ₹1.';

        if (Object.keys(nextErrors).length > 0) {
            setClientErrors(nextErrors);
            return;
        }
        setClientErrors({});
        post('/admin/pay-later/payments');
    };

    return (
        <AdminLayout title="Receive Pay Later Repayment" subtitle="Record an offline Pay Later repayment from a customer or retailer">
            <Head title="Receive Payment - Pay Later" />
            <PayLaterNav />

            <form onSubmit={handleSubmit} noValidate className="max-w-xl bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <UserSearchSelect
                    users={users}
                    value={data.user_id}
                    onChange={(val) => {
                        setData('user_id', val);
                        setClientErrors((prev) => ({ ...prev, user_id: '' }));
                    }}
                    onMissingSelection={(msg) => setClientErrors((prev) => ({ ...prev, user_id: msg }))}
                    error={clientErrors.user_id || errors.user_id}
                />

                {selectedUser && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs space-y-1">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Current Outstanding Dues</span>
                            <span className={`font-bold tabular-nums ${currentDue > 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                                {formatInr(currentDue)}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Repayment Amount</span>
                            <span className="font-bold text-emerald-700 tabular-nums">+{formatInr(validPayAmt)}</span>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-1 font-bold">
                            <span>Remaining Dues</span>
                            <span className={`tabular-nums ${projectedDue > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                                {formatInr(projectedDue)}
                            </span>
                        </div>
                        {selectedUser.pay_later_enabled && (
                            <div className="flex justify-between text-purple-700 font-bold">
                                <span>Available Credit After Repayment</span>
                                <span className="tabular-nums">{formatInr(projectedAvail)}</span>
                            </div>
                        )}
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
                            onChange={(e) => {
                                setData('amount', e.target.value);
                                setClientErrors((prev) => ({ ...prev, amount: '' }));
                            }}
                            className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold"
                        />
                        {(clientErrors.amount || errors.amount) && (
                            <p className="text-xs text-rose-600 mt-1">{clientErrors.amount || errors.amount}</p>
                        )}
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
                        className="w-full mt-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                </div>

                {data.method === 'CHEQUE' && (
                    <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                            type="checkbox"
                            checked={data.confirm_immediately}
                            onChange={(e) => setData('confirm_immediately', e.target.checked)}
                            className="rounded border-slate-300 text-purple-600"
                        />
                        <span>Cheque already cleared (credit Pay Later balance immediately)</span>
                    </label>
                )}

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                    {processing ? 'Recording...' : 'Record Repayment'}
                </button>
            </form>
        </AdminLayout>
    );
}
