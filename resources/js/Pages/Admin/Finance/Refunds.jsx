import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import UserSearchSelect from '@/Components/Finance/UserSearchSelect';
import FinanceNav from './FinanceNav';
import { formatInr } from '@/utils/currency';
import { RotateCcw, CheckCircle2 } from 'lucide-react';

export default function Refunds({ refunds, usersWithAdvance = [] }) {
    const [clientErrors, setClientErrors] = useState({});
    const { data, setData, post, processing, errors, reset } = useForm({
        user_id: '',
        amount: '',
        refund_method: 'CASH',
        reason: '',
        complete_immediately: true,
    });

    const selectedUser = usersWithAdvance.find((u) => String(u.id) === String(data.user_id));

    const handleSubmit = (e) => {
        e.preventDefault();
        const nextErrors = {};
        if (!data.user_id) nextErrors.user_id = 'Please select a user with advance balance.';
        if (!data.amount || Number(data.amount) < 1) nextErrors.amount = 'Please enter a refund amount of at least ₹1.';
        if (!data.reason.trim()) nextErrors.reason = 'Please enter a reason for the refund.';

        if (Object.keys(nextErrors).length > 0) {
            setClientErrors(nextErrors);
            return;
        }
        setClientErrors({});
        if (!confirm(`Process refund of ${formatInr(data.amount || 0)} to ${selectedUser?.name || 'user'}?`)) return;
        post('/admin/finance/refunds', {
            onSuccess: () => reset('amount', 'reason'),
        });
    };

    const completePending = (refundId) => {
        if (!confirm('Mark this pending refund as completed and debit the user ledger?')) return;
        router.post(`/admin/finance/refunds/${refundId}/complete`);
    };

    const rows = refunds?.data || [];

    return (
        <AdminLayout title="Monetary Refunds" subtitle="Return excess advance balances or process payment refunds">
            <Head title="Refunds — Accounts & Finance" />
            <FinanceNav />

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 h-fit">
                        <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                            <RotateCcw className="w-4 h-4 text-purple-600" />
                            Issue Monetary Refund
                        </h2>

                        {usersWithAdvance.length === 0 ? (
                            <p className="text-xs text-slate-500 py-4">
                                No customers or retailers currently hold a positive advance balance eligible for monetary refund.
                            </p>
                        ) : (
                            <form onSubmit={handleSubmit} noValidate className="space-y-3">
                                <UserSearchSelect
                                    users={usersWithAdvance}
                                    value={data.user_id}
                                    onChange={(val) => {
                                        setData('user_id', val);
                                        setClientErrors((prev) => ({ ...prev, user_id: '' }));
                                    }}
                                    label="User (with Advance Balance)"
                                    placeholder="Search user with advance balance..."
                                    balanceField="available_advance"
                                    balanceMode="advance"
                                    onMissingSelection={(msg) => setClientErrors((prev) => ({ ...prev, user_id: msg }))}
                                    error={clientErrors.user_id || errors.user_id}
                                />

                                {selectedUser && (
                                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex justify-between">
                                        <span>Available Advance</span>
                                        <span className="font-bold">{formatInr(selectedUser.available_advance)}</span>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Refund Amount (INR)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="1"
                                        max={selectedUser?.available_advance || undefined}
                                        value={data.amount}
                                        onChange={(e) => {
                                            setData('amount', e.target.value);
                                            setClientErrors((prev) => ({ ...prev, amount: '' }));
                                        }}
                                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                                        placeholder="0.00"
                                    />
                                    {(clientErrors.amount || errors.amount) && (
                                        <p className="text-[11px] text-rose-600 mt-1">{clientErrors.amount || errors.amount}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Refund Method</label>
                                    <select
                                        value={data.refund_method}
                                        onChange={(e) => setData('refund_method', e.target.value)}
                                        className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                                    >
                                        <option value="CASH">Cash</option>
                                        <option value="UPI">UPI</option>
                                        <option value="BANK_TRANSFER">Bank Transfer</option>
                                        <option value="RAZORPAY">Razorpay</option>
                                        <option value="MANUAL">Manual</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                                    <textarea
                                        rows={2}
                                        value={data.reason}
                                        onChange={(e) => {
                                            setData('reason', e.target.value);
                                            setClientErrors((prev) => ({ ...prev, reason: '' }));
                                        }}
                                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                                        placeholder="Reason for monetary refund..."
                                    />
                                    {(clientErrors.reason || errors.reason) && (
                                        <p className="text-[11px] text-rose-600 mt-1">{clientErrors.reason || errors.reason}</p>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="w-full py-2 bg-purple-600 text-white text-xs font-semibold rounded-lg hover:bg-purple-700 disabled:opacity-50"
                                >
                                    {processing ? 'Processing...' : 'Process Refund'}
                                </button>
                            </form>
                        )}
                    </div>

                    <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                                        <th className="py-2.5 px-3">Refund #</th>
                                        <th className="py-2.5 px-3">User</th>
                                        <th className="py-2.5 px-3">Method & Reason</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 px-3 text-right">Amount</th>
                                        <th className="py-2.5 px-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-10 text-center text-slate-400">
                                                No refunds recorded yet.
                                            </td>
                                        </tr>
                                    ) : rows.map((r) => (
                                        <tr key={r.id} className="hover:bg-slate-50/70">
                                            <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                                <div>{r.refund_number}</div>
                                                <div className="text-[10px] text-slate-400">
                                                    {new Date(r.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                {r.user ? (
                                                    <Link href={`/admin/finance/accounts/${r.user.id}`} className="font-semibold text-slate-800 hover:text-purple-600">
                                                        {r.user.name}
                                                    </Link>
                                                ) : '—'}
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-600">
                                                <div className="font-medium text-slate-700">{r.refund_method}</div>
                                                <div className="text-[11px] text-slate-500">{r.reason}</div>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                    r.status === 'COMPLETED'
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : r.status === 'FAILED'
                                                        ? 'bg-rose-100 text-rose-700'
                                                        : 'bg-amber-100 text-amber-700'
                                                }`}>
                                                    {r.status}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                                                {formatInr(r.amount)}
                                            </td>
                                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                                {r.status === 'PENDING' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => completePending(r.id)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white rounded-md text-[11px] font-semibold hover:bg-emerald-700"
                                                    >
                                                        <CheckCircle2 className="w-3 h-3" /> Complete
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
        </AdminLayout>
    );
}
