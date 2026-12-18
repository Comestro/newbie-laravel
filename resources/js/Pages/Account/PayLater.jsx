import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ShopLayout from '../../Layouts/ShopLayout';
import RetailerLayout from '../../Layouts/RetailerLayout';
import PaymentDetailModal from '../../Components/Finance/PaymentDetailModal';
import { openRazorpayCheckout } from '../../utils/razorpay';
import { formatInr } from '../../utils/currency';
import { CreditCard, Eye, ShieldCheck } from 'lucide-react';

export default function PayLater({ summary = {}, orders = [], payments = [], transactions = {} }) {
    const { auth } = usePage().props;
    const user = auth?.user || {};
    const isRetailer = Boolean(user.is_retailer);

    const [payAmount, setPayAmount] = useState(
        summary.outstanding_due > 0 ? String(summary.outstanding_due) : ''
    );
    const [payError, setPayError] = useState('');
    const [paying, setPaying] = useState(false);
    const [selectedPayment, setSelectedPayment] = useState(null);

    const txRows = transactions?.data || [];

    const handlePay = async (e) => {
        e.preventDefault();
        const amount = Number(payAmount);
        if (!Number.isFinite(amount) || amount < 1) {
            setPayError('Please enter an amount of at least ₹1.');
            return;
        }
        setPayError('');
        setPaying(true);

        try {
            const { data } = await axios.post('/pay-later/razorpay-order', { amount });
            await openRazorpayCheckout({
                orderData: data,
                description: `Pay Later Repayment (${formatInr(amount)})`,
                prefill: {
                    name: user.name || '',
                    email: user.email || '',
                    contact: user.phone || '',
                },
                onDismiss: () => setPaying(false),
                onFailure: (msg) => {
                    toast.error(msg);
                    setPaying(false);
                },
                onSuccess: (response) => {
                    router.post('/pay-later/razorpay-verify', {
                        amount,
                        ...response,
                    }, {
                        preserveScroll: true,
                        onFinish: () => setPaying(false),
                    });
                },
            });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Unable to start payment.');
            setPaying(false);
        }
    };

    const content = (
        <div className="max-w-5xl mx-auto space-y-6">
            {!isRetailer && (
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Pay Later</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Manage your Pay Later credit limit, outstanding dues, and repayments
                    </p>
                </div>
            )}

            {!summary.can_access_page ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center space-y-2 shadow-xs">
                    <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">Pay Later is not enabled for your account</p>
                    <p className="text-xs text-slate-500">
                        Contact Newbie Services admin to request Pay Later facility and a credit limit.
                    </p>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                            <p className="text-[11px] font-bold uppercase text-slate-400">Outstanding Dues</p>
                            <p className={`text-2xl font-black mt-1 tabular-nums ${summary.outstanding_due > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                                {formatInr(summary.outstanding_due)}
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                            <p className="text-[11px] font-bold uppercase text-slate-400">Credit Limit</p>
                            <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                                {formatInr(summary.credit_limit)}
                            </p>
                            <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                summary.pay_later_enabled
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}>
                                {summary.pay_later_enabled ? 'Enabled' : 'Disabled'}
                            </span>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                            <p className="text-[11px] font-bold uppercase text-slate-400">Available Credit</p>
                            <p className="text-2xl font-black text-purple-700 mt-1 tabular-nums">
                                {formatInr(summary.available_credit)}
                            </p>
                        </div>
                    </div>

                    {/* Pay Now Card */}
                    <form onSubmit={handlePay} noValidate className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Repay Pay Later Dues</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Pay full dues, a partial amount, or add extra credit for future Pay Later orders.
                                </p>
                            </div>
                            {summary.outstanding_due > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPayAmount(String(summary.outstanding_due));
                                        setPayError('');
                                    }}
                                    className="text-xs font-bold text-purple-600 hover:underline self-start sm:self-center cursor-pointer"
                                >
                                    Fill Full Due ({formatInr(summary.outstanding_due)})
                                </button>
                            )}
                        </div>
                        <div className="mt-4 flex flex-col sm:flex-row gap-3">
                            <div className="flex-1">
                                <input
                                    type="number"
                                    min="1"
                                    step="0.01"
                                    value={payAmount}
                                    onChange={(e) => {
                                        setPayAmount(e.target.value);
                                        setPayError('');
                                    }}
                                    placeholder="Enter amount in ₹"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
                                />
                                {payError && <p className="text-xs text-rose-600 mt-1">{payError}</p>}
                            </div>
                            <button
                                type="submit"
                                disabled={paying}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer h-fit"
                            >
                                <CreditCard className="w-4 h-4" />
                                <span>{paying ? 'Opening Razorpay...' : 'Pay Now'}</span>
                            </button>
                        </div>
                    </form>

                    {/* Recent Pay Later Orders & Payment History */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                            <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Pay Later Orders</h3>
                            <div className="divide-y divide-slate-100 text-xs">
                                {orders.length === 0 ? (
                                    <p className="py-6 text-center text-slate-400">No Pay Later orders yet.</p>
                                ) : (
                                    orders.map((o) => (
                                        <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                                            <div>
                                                <p className="font-bold text-slate-800">#{o.order_number}</p>
                                                <p className="text-[11px] text-slate-500">
                                                    {new Date(o.created_at).toLocaleDateString('en-IN')} • {o.status} • {o.payment_status}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-bold text-slate-900 tabular-nums">{formatInr(o.total_amount)}</p>
                                                {Number(o.paid_amount) > 0 && Number(o.paid_amount) < Number(o.total_amount) && (
                                                    <p className="text-[10px] text-emerald-600">Paid: {formatInr(o.paid_amount)}</p>
                                                )}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                            <h3 className="text-sm font-bold text-slate-900 mb-3">Payment History</h3>
                            <div className="divide-y divide-slate-100 text-xs">
                                {payments.length === 0 ? (
                                    <p className="py-6 text-center text-slate-400">No Pay Later payments yet.</p>
                                ) : (
                                    payments.map((p) => (
                                        <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                                            <div>
                                                <p className="font-bold text-slate-800">
                                                    {formatInr(p.amount)} • {p.method} ({p.status})
                                                </p>
                                                <p className="text-[11px] text-slate-400">
                                                    {p.receipt_number || 'Pending'} • {new Date(p.created_at).toLocaleDateString('en-IN')}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedPayment(p)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                                            >
                                                <Eye className="w-3 h-3" /> View Detail
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Transaction History */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                        <div className="p-4 border-b border-slate-100">
                            <h3 className="text-sm font-bold text-slate-900">Pay Later Transaction History</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                                    <tr>
                                        <th className="py-3 px-4">Date</th>
                                        <th className="py-3 px-4">Type</th>
                                        <th className="py-3 px-4">Particulars</th>
                                        <th className="py-3 px-4 text-right">Amount</th>
                                        <th className="py-3 px-4 text-right">Balance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {txRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="py-8 text-center text-slate-400">No transactions yet.</td>
                                        </tr>
                                    ) : (
                                        txRows.map((tx) => {
                                            const isDebit = ['PURCHASE', 'REFUND', 'PAYMENT_REVERSAL', 'DEBIT_ADJUSTMENT'].includes(tx.type);
                                            return (
                                                <tr key={tx.id}>
                                                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                                                        {new Date(tx.created_at).toLocaleDateString('en-IN')}
                                                    </td>
                                                    <td className="py-2.5 px-4 whitespace-nowrap">
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                                                            {String(tx.type).replaceAll('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-4 text-slate-700">{tx.description || '—'}</td>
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
                </>
            )}

            <PaymentDetailModal payment={selectedPayment} onClose={() => setSelectedPayment(null)} />
        </div>
    );

    if (isRetailer) {
        return (
            <RetailerLayout title="Pay Later" subtitle="Manage your Pay Later credit limit and dues">
                <Head title="Pay Later" />
                {content}
            </RetailerLayout>
        );
    }

    return (
        <ShopLayout>
            <Head title="Pay Later" />
            <div className="py-8 px-4 sm:px-6 lg:px-8">{content}</div>
        </ShopLayout>
    );
}
