import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { AlertTriangle, Coins, Wallet, X } from 'lucide-react';
import { formatInr } from '../../utils/currency';

export default function CancelOrderModal({ order, preview, onClose }) {
    const destinations = preview?.available_destinations || [];
    const hasDestinationChoice =
        Boolean(preview) &&
        preview.payment_method !== 'PAY_LATER' &&
        Number(preview.refundable_amount) > 0 &&
        destinations.length > 0;

    const [destination, setDestination] = useState(
        destinations.includes('PAY_LATER_CREDIT')
            ? 'PAY_LATER_CREDIT'
            : destinations[0] || ''
    );
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);

    if (!preview) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (submitting) return;
        setSubmitting(true);

        router.post(
            `/admin/orders/${order.id}/cancel`,
            {
                refund_destination: hasDestinationChoice ? destination : null,
                cancellation_reason: reason.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => onClose?.(),
                onFinish: () => setSubmitting(false),
            }
        );
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
            onClick={onClose}
        >
            <form
                onSubmit={handleSubmit}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden"
            >
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        <h3 className="text-sm font-bold text-slate-900">
                            Cancel Order #{preview.order_number}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
                    {/* Order & Payment Summary */}
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-1.5">
                        <div className="flex justify-between">
                            <span className="text-slate-500">Customer / Retailer</span>
                            <span className="font-bold text-slate-900">{order.user?.name || 'Guest'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Payment Method & Status</span>
                            <span className="font-semibold text-slate-800">
                                {preview.payment_method} • {preview.payment_status}
                            </span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-500">Order Total</span>
                            <span className="font-bold text-slate-900 tabular-nums">{formatInr(preview.order_total)}</span>
                        </div>
                        {preview.payment_method !== 'PAY_LATER' && (
                            <div className="flex justify-between">
                                <span className="text-slate-500">Actual Amount Paid</span>
                                <span className="font-bold text-emerald-700 tabular-nums">{formatInr(preview.actual_paid)}</span>
                            </div>
                        )}
                        {Number(preview.original_points_used) > 0 && (
                            <div className="flex justify-between text-amber-800">
                                <span>Redeemed Loyalty Points (Auto-Restored)</span>
                                <span className="font-bold">{Number(preview.original_points_used).toLocaleString()} pts</span>
                            </div>
                        )}
                    </div>

                    {/* Payment-method specific refund summary */}
                    {preview.payment_method === 'PAY_LATER' ? (
                        <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3.5 space-y-1 text-purple-900">
                            <p className="font-bold flex items-center gap-1.5">
                                <Wallet className="w-3.5 h-3.5 text-purple-600" />
                                <span>Automatic Available Credit Restoration</span>
                            </p>
                            <p className="text-[11px] text-purple-800">
                                Reversing this Pay Later order will restore{' '}
                                <strong>{formatInr(preview.pay_later_reversible_amount)}</strong> to the user&apos;s Available Credit
                                (any repayments already made remain in their Pay Later balance).
                            </p>
                        </div>
                    ) : Number(preview.refundable_amount) <= 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-slate-600">
                            No monetary refund is required (unpaid order). Inventory and any redeemed loyalty points will be restored.
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 flex items-center justify-between">
                                <span className="font-bold text-emerald-900">Refundable Amount</span>
                                <span className="text-base font-black text-emerald-700 tabular-nums">
                                    {formatInr(preview.refundable_amount)}
                                </span>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Select Refund Destination
                                </label>
                                <div className="space-y-2">
                                    {destinations.includes('PAY_LATER_CREDIT') && (
                                        <label
                                            onClick={() => setDestination('PAY_LATER_CREDIT')}
                                            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                                                destination === 'PAY_LATER_CREDIT'
                                                    ? 'border-purple-500 bg-purple-50/50'
                                                    : 'border-slate-200 hover:border-slate-300'
                                            }`}
                                        >
                                            <input
                                                type="radio"
                                                name="refund_destination"
                                                checked={destination === 'PAY_LATER_CREDIT'}
                                                onChange={() => setDestination('PAY_LATER_CREDIT')}
                                                className="mt-0.5 accent-purple-600"
                                            />
                                            <div className="flex-1">
                                                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                                                    <Wallet className="w-3.5 h-3.5 text-purple-600" />
                                                    <span>Refund to Pay Later Credit</span>
                                                </p>
                                                <p className="text-[11px] text-slate-500 mt-0.5">
                                                    Credits {formatInr(preview.refundable_amount)} to user&apos;s Pay Later Available Credit.
                                                </p>
                                            </div>
                                        </label>
                                    )}

                                    <label
                                        onClick={() => setDestination('LOYALTY_POINTS')}
                                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                                            destination === 'LOYALTY_POINTS'
                                                ? 'border-purple-500 bg-purple-50/50'
                                                : 'border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="refund_destination"
                                            checked={destination === 'LOYALTY_POINTS'}
                                            onChange={() => setDestination('LOYALTY_POINTS')}
                                            className="mt-0.5 accent-purple-600"
                                        />
                                        <div className="flex-1">
                                            <p className="font-bold text-slate-900 flex items-center gap-1.5">
                                                <Coins className="w-3.5 h-3.5 text-amber-600" />
                                                <span>Refund to Loyalty Points</span>
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Credits{' '}
                                                <strong className="text-purple-700">
                                                    {Number(preview.converted_loyalty_points).toLocaleString()} pts
                                                </strong>{' '}
                                                ({preview.conversion_rate} pts/₹1) to user&apos;s Loyalty Wallet.
                                            </p>
                                        </div>
                                    </label>
                                </div>
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Cancellation Reason (optional)
                        </label>
                        <textarea
                            rows={2}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Reason for cancelling this order..."
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/30"
                        />
                    </div>
                </div>

                <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                        Keep Order
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                        {submitting ? 'Processing...' : 'Cancel Order & Process Refund'}
                    </button>
                </div>
            </form>
        </div>
    );
}
