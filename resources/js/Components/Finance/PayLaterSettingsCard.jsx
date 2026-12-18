import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Wallet } from 'lucide-react';
import { formatInr } from '../../utils/currency';

export default function PayLaterSettingsCard({ userId, payLaterSummary = null }) {
    const form = useForm({
        pay_later_enabled: Boolean(payLaterSummary?.pay_later_enabled),
        credit_limit: String(payLaterSummary?.credit_limit ?? 0),
    });

    if (!payLaterSummary || !userId) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        form.post(`/admin/pay-later/users/${userId}/settings`, {
            preserveScroll: true,
        });
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-purple-600" />
                    <span>Pay Later Facility</span>
                </h3>
                <Link
                    href={`/admin/pay-later/users/${userId}`}
                    className="text-xs font-semibold text-purple-600 hover:underline"
                >
                    View Details →
                </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Outstanding Due</p>
                    <p className={`text-sm font-black mt-0.5 tabular-nums ${payLaterSummary.outstanding_due > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                        {formatInr(payLaterSummary.outstanding_due)}
                    </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Available Credit</p>
                    <p className="text-sm font-black text-purple-700 mt-0.5 tabular-nums">
                        {formatInr(payLaterSummary.available_credit)}
                    </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Credit Limit</p>
                    <p className="text-sm font-black text-slate-900 mt-0.5 tabular-nums">
                        {formatInr(payLaterSummary.credit_limit)}
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex flex-wrap items-end gap-3 pt-1">
                <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={form.data.pay_later_enabled}
                        onChange={(e) => {
                            const checked = e.target.checked;
                            form.setData((prev) => ({
                                ...prev,
                                pay_later_enabled: checked,
                                credit_limit: checked && Number(prev.credit_limit || 0) <= 0 ? '1000' : prev.credit_limit,
                            }));
                        }}
                        className="rounded border-slate-300 text-purple-600"
                    />
                    <span>Enable Pay Later</span>
                </label>

                <div className="flex-1 min-w-[160px]">
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Credit Limit (₹)</label>
                    <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.data.credit_limit}
                        onChange={(e) => form.setData('credit_limit', e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                    />
                    {form.errors.credit_limit && (
                        <p className="text-[11px] text-rose-600 mt-1">{form.errors.credit_limit}</p>
                    )}
                </div>

                <button
                    type="submit"
                    disabled={form.processing}
                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                    {form.processing ? 'Saving...' : 'Save Pay Later'}
                </button>
            </form>
        </div>
    );
}
