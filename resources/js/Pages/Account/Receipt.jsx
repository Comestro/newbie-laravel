import React from 'react';
import { Head } from '@inertiajs/react';
import { Printer, X } from 'lucide-react';
import { balanceMeta, formatInr } from '../../utils/currency';

export default function Receipt({ payment, business = {}, balanceBefore = 0, balanceAfter = 0 }) {
    const user = payment?.user || {};
    const beforeMeta = balanceMeta(balanceBefore);
    const afterMeta = balanceMeta(balanceAfter);

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900 py-8 px-4 print:bg-white print:p-0">
            <Head title={`Receipt ${payment?.receipt_number || ''} - Newbie Service`} />

            <div className="max-w-2xl mx-auto mb-4 flex justify-end gap-2 print:hidden">
                <button
                    type="button"
                    onClick={() => window.history.back()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                    <span>Back</span>
                </button>
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold cursor-pointer"
                >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / Save PDF</span>
                </button>
            </div>

            <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 print:shadow-none print:border-0">
                <div className="flex flex-col sm:flex-row sm:justify-between gap-4 pb-5 border-b border-slate-200">
                    <div>
                        <p className="text-xl font-black text-purple-600">{business.store_name || 'Newbie Service'}</p>
                        <p className="text-xs text-slate-500 mt-1">{business.store_address}</p>
                        <p className="text-xs text-slate-500">{business.store_phone} • {business.store_email}</p>
                        {business.store_gstin && <p className="text-xs text-slate-500">GSTIN: {business.store_gstin}</p>}
                    </div>
                    <div className="sm:text-right">
                        <h1 className="text-lg font-extrabold text-slate-900">PAYMENT RECEIPT</h1>
                        <p className="text-xs text-slate-600 mt-1"><strong>Receipt #:</strong> {payment?.receipt_number || '-'}</p>
                        <p className="text-xs text-slate-600">
                            <strong>Date:</strong> {payment?.paid_at ? new Date(payment.paid_at).toLocaleString('en-IN') : '-'}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-6 text-xs">
                    <div className="bg-slate-50 rounded-xl p-4">
                        <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Received From</p>
                        <p className="font-bold text-slate-900">{user.name}</p>
                        {user.retailer_profile?.shop_name && <p className="text-slate-700">{user.retailer_profile.shop_name}</p>}
                        {user.phone && <p className="text-slate-600">{user.phone}</p>}
                        <p className="text-slate-500">{user.email}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-4 space-y-1">
                        <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Payment Details</p>
                        <p><strong>Method:</strong> {payment?.method}</p>
                        <p><strong>Scope:</strong> {payment?.payment_scope || 'ACCOUNT'}</p>
                        {payment?.transaction_reference && <p><strong>Reference:</strong> {payment.transaction_reference}</p>}
                        {payment?.recorded_by?.name && <p><strong>Recorded By:</strong> {payment.recorded_by.name}</p>}
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                        <span className="text-slate-500">Balance Before Payment</span>
                        <span className={`font-bold ${beforeMeta.textClass}`}>{beforeMeta.formatted}</span>
                    </div>
                    <div className="flex justify-between text-sm font-extrabold text-emerald-700 border-y border-slate-100 py-2">
                        <span>Amount Received</span>
                        <span>{formatInr(payment?.amount)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-slate-500">Balance After Payment</span>
                        <span className={`font-bold ${afterMeta.textClass}`}>{afterMeta.formatted}</span>
                    </div>
                </div>

                {payment?.notes && (
                    <p className="text-xs text-slate-500 mt-4"><strong>Notes:</strong> {payment.notes}</p>
                )}
            </div>
        </div>
    );
}
