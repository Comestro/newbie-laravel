import React from 'react';
import { X } from 'lucide-react';
import { formatInr } from '../../utils/currency';

export default function PaymentDetailModal({ payment, onClose }) {
    if (!payment) return null;

    const paidDate = payment.paid_at || payment.created_at;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">Payment Details</h3>
                        {payment.receipt_number && (
                            <p className="text-[11px] text-slate-500 mt-0.5">{payment.receipt_number}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-5 space-y-4 text-xs">
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3 flex items-center justify-between">
                        <span className="font-semibold text-emerald-800">Amount</span>
                        <span className="text-lg font-black text-emerald-700 tabular-nums">
                            {formatInr(payment.amount)}
                        </span>
                    </div>

                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                        <div className="flex justify-between px-3.5 py-2.5">
                            <span className="text-slate-500">Status</span>
                            <span className={`font-bold ${
                                payment.status === 'PAID'
                                    ? 'text-emerald-700'
                                    : payment.status === 'FAILED'
                                    ? 'text-rose-600'
                                    : 'text-amber-600'
                            }`}>
                                {payment.status}
                            </span>
                        </div>
                        <div className="flex justify-between px-3.5 py-2.5">
                            <span className="text-slate-500">Payment Method</span>
                            <span className="font-semibold text-slate-900">{payment.method}</span>
                        </div>
                        <div className="flex justify-between px-3.5 py-2.5">
                            <span className="text-slate-500">Date</span>
                            <span className="font-medium text-slate-800">
                                {paidDate
                                    ? new Date(paidDate).toLocaleString('en-IN', {
                                          day: '2-digit',
                                          month: 'short',
                                          year: 'numeric',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                      })
                                    : '—'}
                            </span>
                        </div>
                        {(payment.transaction_reference || payment.gateway_payment_id) && (
                            <div className="flex justify-between gap-3 px-3.5 py-2.5">
                                <span className="text-slate-500 shrink-0">Reference ID</span>
                                <span className="font-mono text-[11px] font-semibold text-slate-800 text-right break-all">
                                    {payment.transaction_reference || payment.gateway_payment_id}
                                </span>
                            </div>
                        )}
                    </div>

                    {payment.notes && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-slate-600">
                            <span className="font-semibold text-slate-800">Notes: </span>
                            {payment.notes}
                        </div>
                    )}
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
