import React from 'react';
import { Head } from '@inertiajs/react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import { balanceMeta, formatInr } from '../../utils/currency';

function numberToIndianWords(num) {
    const amount = Math.floor(Math.abs(Number(num) || 0));
    if (amount === 0) return 'Zero Rupees Only';

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const twoDigits = (n) => {
        if (n < 20) return ones[n];
        return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`.trim();
    };

    const threeDigits = (n) => {
        const h = Math.floor(n / 100);
        const r = n % 100;
        return `${h ? `${ones[h]} Hundred${r ? ' ' : ''}` : ''}${r ? twoDigits(r) : ''}`.trim();
    };

    const parts = [];
    const crore = Math.floor(amount / 10000000);
    const lakh = Math.floor((amount % 10000000) / 100000);
    const thousand = Math.floor((amount % 100000) / 1000);
    const rest = amount % 1000;

    if (crore) parts.push(`${twoDigits(crore)} Crore`);
    if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest) parts.push(threeDigits(rest));

    return `Rupees ${parts.join(' ')} Only`;
}

export default function Receipt({ payment, business = {}, balanceBefore = 0, balanceAfter = 0 }) {
    const user = payment?.user || {};
    const beforeMeta = balanceMeta(balanceBefore);
    const afterMeta = balanceMeta(balanceAfter);
    const paidDate = payment?.paid_at
        ? new Date(payment.paid_at).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '-';

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900 py-8 px-4 print:bg-white print:p-0">
            <Head title={`Receipt ${payment?.receipt_number || ''} - ${business.store_name || 'Newbie Service'}`} />

            <div className="max-w-2xl mx-auto mb-4 flex items-center justify-between gap-2 print:hidden">
                <button
                    type="button"
                    onClick={() => window.history.back()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                    <span>Back</span>
                </button>
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / Save PDF</span>
                </button>
            </div>

            <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:shadow-none print:border print:border-slate-300 print:rounded-none">
                <div className="h-1.5 bg-gradient-to-r from-purple-600 via-purple-500 to-emerald-500" />

                <div className="p-6 sm:p-8 space-y-6">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-200">
                        <div className="space-y-1">
                            <img src="/logo.png" alt={business.store_name || 'Newbie'} className="h-7 w-auto mb-1.5" />
                            <p className="text-sm font-bold text-slate-900">{business.store_name || 'Newbie Services'}</p>
                            {business.store_address && (
                                <p className="text-xs text-slate-500 max-w-xs leading-relaxed">{business.store_address}</p>
                            )}
                            <p className="text-xs text-slate-500">
                                {[business.store_phone, business.store_email].filter(Boolean).join(' • ')}
                            </p>
                            {business.store_gstin && (
                                <p className="text-[11px] font-semibold text-slate-600">GSTIN: {business.store_gstin}</p>
                            )}
                        </div>

                        <div className="sm:text-right space-y-1.5">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>PAYMENT RECEIVED</span>
                            </div>
                            <h1 className="text-lg font-black tracking-tight text-slate-900">PAYMENT RECEIPT</h1>
                            <div className="text-xs text-slate-600 space-y-0.5">
                                <p>
                                    <span className="text-slate-400">Receipt #:</span>{' '}
                                    <span className="font-bold text-slate-900">{payment?.receipt_number || '-'}</span>
                                </p>
                                <p>
                                    <span className="text-slate-400">Date:</span>{' '}
                                    <span className="font-medium text-slate-800">{paidDate}</span>
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Highlighted Amount Box */}
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Amount Received</p>
                            <p className="text-xs text-emerald-800/80 mt-0.5">{numberToIndianWords(payment?.amount)}</p>
                        </div>
                        <p className="text-2xl sm:text-3xl font-black text-emerald-700 tabular-nums">
                            {formatInr(payment?.amount)}
                        </p>
                    </div>

                    {/* Customer & Payment Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Received From</p>
                            <p className="font-bold text-sm text-slate-900">{user.name || 'Customer'}</p>
                            {user.retailer_profile?.shop_name && (
                                <p className="font-semibold text-purple-700">{user.retailer_profile.shop_name}</p>
                            )}
                            {user.phone && <p className="text-slate-600">{user.phone}</p>}
                            {user.email && <p className="text-slate-500">{user.email}</p>}
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-1.5">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Payment Details</p>
                            <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Payment Mode</span>
                                <span className="font-bold text-slate-900">{payment?.method || '-'}</span>
                            </div>
                            <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Payment Type</span>
                                <span className="font-semibold text-slate-800">
                                    {payment?.order?.order_number ? `Order #${payment.order.order_number}` : 'Account Payment'}
                                </span>
                            </div>
                            {(payment?.transaction_reference || payment?.gateway_payment_id) && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-500">Reference ID</span>
                                    <span className="font-mono text-[11px] font-semibold text-slate-800">
                                        {payment.transaction_reference || payment.gateway_payment_id}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Account Balance Summary */}
                    <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
                        <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Account Balance Summary
                        </div>
                        <div className="divide-y divide-slate-100">
                            <div className="flex justify-between items-center px-4 py-2.5">
                                <span className="text-slate-600">Previous Balance</span>
                                <span className={`font-bold tabular-nums ${beforeMeta.textClass}`}>{beforeMeta.formatted}</span>
                            </div>
                            <div className="flex justify-between items-center px-4 py-2.5 bg-emerald-50/40">
                                <span className="font-semibold text-emerald-800">Less / Credited (This Payment)</span>
                                <span className="font-extrabold text-emerald-700 tabular-nums">+ {formatInr(payment?.amount)}</span>
                            </div>
                            <div className="flex justify-between items-center px-4 py-3 bg-slate-50/70">
                                <div>
                                    <span className="font-bold text-slate-900">Updated Balance</span>
                                    <span className="ml-2 text-[10px] font-semibold text-slate-500">({afterMeta.label})</span>
                                </div>
                                <span className={`text-sm font-black tabular-nums ${afterMeta.textClass}`}>{afterMeta.formatted}</span>
                            </div>
                        </div>
                    </div>

                    {payment?.notes && (
                        <div className="rounded-lg bg-amber-50/60 border border-amber-200/70 px-3.5 py-2.5 text-xs text-amber-900">
                            <span className="font-bold">Notes:</span> {payment.notes}
                        </div>
                    )}

                    {/* Footer */}
                    <div className="pt-4 border-t border-dashed border-slate-200 text-[11px] text-slate-400">
                        <p className="font-semibold text-slate-600">Thank you for your payment!</p>
                        <p>This is a computer-generated receipt from {business.store_name || 'Newbie Services'}.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
