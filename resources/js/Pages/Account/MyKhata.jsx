import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import CustomerLayout from '../../Layouts/CustomerLayout';
import RetailerLayout from '../../Layouts/RetailerLayout';
import { openRazorpayCheckout } from '../../utils/razorpay';
import { balanceMeta, formatInr } from '../../utils/currency';
import { CreditCard, FileText, Printer, Receipt, Wallet } from 'lucide-react';

export default function MyKhata({ summary = {}, transactions = {}, payments = {}, refunds = [], filters = {} }) {
    const { auth } = usePage().props;
    const user = auth?.user || {};
    const Layout = user?.is_retailer ? RetailerLayout : CustomerLayout;

    const [payAmount, setPayAmount] = useState(
        summary.outstanding_due > 0 ? String(summary.outstanding_due) : '1000'
    );
    const [paying, setPaying] = useState(false);
    const [from, setFrom] = useState(filters.from || '');
    const [to, setTo] = useState(filters.to || '');

    const meta = balanceMeta(summary.current_balance);
    const txRows = transactions?.data || [];
    const paymentRows = payments?.data || [];

    const handlePayOnline = async (e) => {
        e.preventDefault();
        const amount = Number(payAmount);
        if (!amount || amount < 1) {
            toast.error('Please enter a valid amount (minimum ₹1).');
            return;
        }

        setPaying(true);
        try {
            const { data } = await axios.post('/my-khata/razorpay-order', { amount });
            await openRazorpayCheckout({
                orderData: data,
                description: `Account Payment (₹${amount})`,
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
                    router.post('/my-khata/razorpay-verify', {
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

    const applyFilter = (e) => {
        e.preventDefault();
        router.get('/my-khata', { from: from || undefined, to: to || undefined }, { preserveState: true });
    };

    return (
        <Layout
            title="My Khata"
            subtitle="Track your confirmed purchases, payments, advance balance, and account statement"
            action={(
                <Link
                    href={`/my-khata/statement${from || to ? `?from=${from}&to=${to}` : ''}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold shadow-xs transition"
                >
                    <Printer className="w-3.5 h-3.5 text-purple-600" />
                    <span>Account Statement</span>
                </Link>
            )}
        >
            <Head title="My Khata - Newbie Service" />

            <div className="space-y-6">
                {/* Balance & Payment Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Current Balance</span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass}`}>
                                {meta.label}
                            </span>
                        </div>
                        <p className={`text-3xl font-black mt-3 tabular-nums ${meta.textClass}`}>{meta.formatted}</p>
                        <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-100 text-xs">
                            <div>
                                <p className="text-slate-400">Confirmed Purchases</p>
                                <p className="font-bold text-slate-800 tabular-nums">{formatInr(summary.total_purchases)}</p>
                            </div>
                            <div>
                                <p className="text-slate-400">Total Payments</p>
                                <p className="font-bold text-emerald-700 tabular-nums">{formatInr(summary.total_payments)}</p>
                            </div>
                        </div>
                    </div>

                    {/* Make Payment Card */}
                    <form
                        onSubmit={handlePayOnline}
                        className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between"
                    >
                        <div>
                            <div className="flex items-center gap-2 text-slate-900">
                                <Wallet className="w-4 h-4 text-purple-600" />
                                <h2 className="text-sm font-bold">Make Account Payment</h2>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                Pay any amount to settle dues or add advance balance. Advance automatically adjusts against future confirmed orders.
                            </p>
                        </div>
                        <div className="mt-4 flex flex-col sm:flex-row gap-3">
                            <input
                                type="number"
                                min="1"
                                step="0.01"
                                value={payAmount}
                                onChange={(e) => setPayAmount(e.target.value)}
                                placeholder="Enter amount in ₹"
                                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
                                required
                            />
                            <button
                                type="submit"
                                disabled={paying}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer"
                            >
                                <CreditCard className="w-4 h-4" />
                                <span>{paying ? 'Opening Razorpay...' : 'Pay Online'}</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Transaction Ledger */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <h3 className="text-sm font-bold text-slate-900">Transaction History</h3>
                        <form onSubmit={applyFilter} className="flex flex-wrap items-center gap-2 text-xs">
                            <input
                                type="date"
                                value={from}
                                onChange={(e) => setFrom(e.target.value)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                            />
                            <span className="text-slate-400">to</span>
                            <input
                                type="date"
                                value={to}
                                onChange={(e) => setTo(e.target.value)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                            />
                            <button
                                type="submit"
                                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                            >
                                Filter
                            </button>
                        </form>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                                <tr>
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-4">Particulars</th>
                                    <th className="py-3 px-4 text-right">Debit</th>
                                    <th className="py-3 px-4 text-right">Credit</th>
                                    <th className="py-3 px-4 text-right">Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {txRows.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-slate-400">
                                            No ledger transactions yet.
                                        </td>
                                    </tr>
                                ) : (
                                    txRows.map((tx) => {
                                        const balMeta = balanceMeta(tx.balance_after);
                                        return (
                                            <tr key={tx.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 whitespace-nowrap text-slate-500">
                                                    {new Date(tx.created_at).toLocaleDateString('en-IN', {
                                                        day: '2-digit',
                                                        month: 'short',
                                                        year: 'numeric',
                                                    })}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <p className="font-semibold text-slate-800">{tx.description || tx.type}</p>
                                                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                                                        <span>{tx.type}</span>
                                                        {tx.order?.order_number && (
                                                            <Link
                                                                href={`/order-view/${tx.order.order_number}`}
                                                                className="text-purple-600 hover:underline font-semibold"
                                                            >
                                                                #{tx.order.order_number}
                                                            </Link>
                                                        )}
                                                        {tx.payment?.id && (
                                                            <Link
                                                                href={`/my-khata/receipts/${tx.payment.id}`}
                                                                className="text-emerald-600 hover:underline font-semibold"
                                                            >
                                                                {tx.payment.receipt_number || 'Receipt'}
                                                            </Link>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4 text-right font-semibold text-rose-600 tabular-nums">
                                                    {Number(tx.debit) > 0 ? formatInr(tx.debit) : '—'}
                                                </td>
                                                <td className="py-3 px-4 text-right font-semibold text-emerald-600 tabular-nums">
                                                    {Number(tx.credit) > 0 ? formatInr(tx.credit) : '—'}
                                                </td>
                                                <td className={`py-3 px-4 text-right font-bold tabular-nums ${balMeta.textClass}`}>
                                                    {balMeta.formatted}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Payment Receipts */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-purple-600" />
                        <h3 className="text-sm font-bold text-slate-900">Payment History &amp; Receipts</h3>
                    </div>
                    <div className="divide-y divide-slate-100">
                        {paymentRows.length === 0 ? (
                            <p className="p-6 text-center text-xs text-slate-400">No payments recorded yet.</p>
                        ) : (
                            paymentRows.map((p) => (
                                <div key={p.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                                    <div>
                                        <p className="font-bold text-slate-800">
                                            {formatInr(p.amount)} • {p.method}
                                            {p.receipt_number ? ` (${p.receipt_number})` : ''}
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            Status: <span className="font-semibold">{p.status}</span>
                                            {p.order?.order_number ? ` • Order #${p.order.order_number}` : ' • Account Payment'}
                                        </p>
                                    </div>
                                    {p.receipt_number && (
                                        <Link
                                            href={`/my-khata/receipts/${p.id}`}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                                        >
                                            <FileText className="w-3.5 h-3.5" />
                                            <span>Receipt</span>
                                        </Link>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </Layout>
    );
}
