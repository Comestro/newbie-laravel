import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout, { useRecordPaymentModal } from '../../../Layouts/AdminLayout';
import {
    ArrowLeft,
    Banknote,
    BookOpen,
    CheckCircle2,
    Coins,
    Gift,
    Phone,
    RotateCcw,
    Save,
    SlidersHorizontal,
    Store,
} from 'lucide-react';

function formatInr(value) {
    return Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function MoqOverrideRow({ retailerId, product }) {
    const [minQty, setMinQty] = useState(String(product.override?.min_qty ?? product.default_min_qty));
    const [customPrice, setCustomPrice] = useState(
        product.override?.custom_price !== null && product.override?.custom_price !== undefined
            ? String(product.override.custom_price)
            : ''
    );
    const [saving, setSaving] = useState(false);

    const hasOverride = Boolean(product.override);
    const isDirty =
        Number(minQty) !== Number(product.override?.min_qty ?? product.default_min_qty) ||
        (customPrice !== '' ? Number(customPrice) : null) !== (product.override?.custom_price ?? null);

    const handleSave = (e) => {
        e.preventDefault();
        setSaving(true);
        router.post(
            route('admin.retailers.moqs.upsert', retailerId),
            {
                product_id: product.id,
                min_qty: Math.max(1, parseInt(minQty, 10) || 1),
                custom_price: customPrice !== '' ? customPrice : null,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    const handleReset = () => {
        if (!product.override?.id) return;
        setSaving(true);
        router.delete(route('admin.retailers.moqs.destroy', [retailerId, product.override.id]), {
            preserveScroll: true,
            onSuccess: () => {
                setMinQty(String(product.default_min_qty));
                setCustomPrice('');
            },
            onFinish: () => setSaving(false),
        });
    };

    return (
        <tr className="hover:bg-slate-50/70 transition">
            <td className="py-3 px-4">
                <div className="font-bold text-slate-900">{product.name}</div>
                <div className="text-[11px] text-slate-500">
                    {product.sku || 'No SKU'} • {product.unit}
                </div>
            </td>
            <td className="py-3 px-4 text-slate-600 tabular-nums">
                {product.default_min_qty} {product.unit}
            </td>
            <td className="py-3 px-4 text-slate-600 tabular-nums">₹{formatInr(product.price)}</td>
            <td className="py-3 px-4">
                <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    className={`w-24 min-h-[40px] px-2.5 rounded-xl border text-sm font-bold tabular-nums focus:outline-none ${
                        hasOverride
                            ? 'border-amber-300 bg-amber-50/60 text-amber-900 focus:border-slate-900'
                            : 'border-slate-200 bg-white text-slate-900 focus:border-slate-900'
                    }`}
                />
            </td>
            <td className="py-3 px-4">
                <input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    placeholder={`₹${formatInr(product.price)}`}
                    className="w-28 min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
            </td>
            <td className="py-3 px-4 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                            isDirty || !hasOverride
                                ? 'bg-slate-900 hover:bg-slate-800 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                    </button>
                    {hasOverride && (
                        <button
                            type="button"
                            onClick={handleReset}
                            disabled={saving}
                            className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition"
                            title="Revert to Global MOQ"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset</span>
                        </button>
                    )}
                </div>
            </td>
        </tr>
    );
}

function RetailerShowContent({ retailer, ledgerEntries = [], coinTransactions = [], products = [] }) {
    const { openPaymentModal } = useRecordPaymentModal();
    const [activeSection, setActiveSection] = useState('passbook');

    const bonusForm = useForm({
        retailer_profile_id: retailer.id,
        coins: '',
        description: '',
    });

    const handleBonusSubmit = (e) => {
        e.preventDefault();
        bonusForm.post(route('admin.coins.bonus'), {
            preserveScroll: true,
            onSuccess: () => bonusForm.reset('coins', 'description'),
        });
    };

    const balanceTone =
        retailer.balance_status === 'DUE'
            ? 'text-rose-600'
            : retailer.balance_status === 'ADVANCE'
              ? 'text-emerald-600'
              : 'text-slate-900';

    const balanceLabel =
        retailer.balance_status === 'DUE'
            ? `₹${formatInr(retailer.due_amount)} Due`
            : retailer.balance_status === 'ADVANCE'
              ? `₹${formatInr(retailer.advance_amount)} Advance`
              : '₹0.00 Settled';

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                    href="/admin/retailers"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Retailers & Ledger</span>
                </Link>

                <div className="flex items-center gap-2">
                    {retailer.kyc_status === 'PENDING' && (
                        <button
                            type="button"
                            onClick={() =>
                                router.post(route('admin.reviewretailer.approve', retailer.user_id), {}, { preserveScroll: true })
                            }
                            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Approve KYC</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => openPaymentModal(retailer.id)}
                        className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <Banknote className="w-4 h-4 text-emerald-400" />
                        <span>+ Collect Cash / Payment</span>
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                        <Store className="w-4 h-4 text-slate-400" />
                        <span>Shop Details</span>
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900 mt-2">{retailer.shop_name}</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                        {retailer.owner_name} • {retailer.kyc_status}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        {retailer.phone && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                                <Phone className="w-3.5 h-3.5 text-slate-400" /> {retailer.phone}
                            </span>
                        )}
                        {retailer.gst_number && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px]">
                                GST: {retailer.gst_number}
                            </span>
                        )}
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Running Khata Balance
                    </span>
                    <div className="my-2">
                        <p className={`text-3xl font-extrabold tabular-nums ${balanceTone}`}>{balanceLabel}</p>
                        <p className="text-xs text-slate-500 mt-1">
                            {retailer.balance_status === 'DUE'
                                ? 'Retailer owes this receivable balance.'
                                : retailer.balance_status === 'ADVANCE'
                                  ? 'Retailer holds advance credit for future orders.'
                                  : 'Account is completely settled.'}
                        </p>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Reward Coin Balance
                        </span>
                        <Coins className="w-5 h-5 text-amber-500" />
                    </div>
                    <p className="text-3xl font-extrabold text-amber-600 tabular-nums my-2">
                        {Number(retailer.coin_balance || 0).toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500">Awarded strictly on actual cash/payments received.</p>
                </div>
            </div>

            {/* Navigation Pills */}
            <div className="flex items-center gap-2 overflow-x-auto">
                <button
                    type="button"
                    onClick={() => setActiveSection('passbook')}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer transition ${
                        activeSection === 'passbook'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                >
                    <BookOpen className="w-4 h-4" />
                    <span>Khata Passbook ({ledgerEntries.length})</span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveSection('moqs')}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer transition ${
                        activeSection === 'moqs'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>Custom MOQ Overrides</span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveSection('coins')}
                    className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer transition ${
                        activeSection === 'coins'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                >
                    <Coins className="w-4 h-4" />
                    <span>Coins & Bonus ({coinTransactions.length})</span>
                </button>
            </div>

            {/* Section 1: Khata Passbook */}
            {activeSection === 'passbook' && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Khata Passbook</h3>
                            <p className="text-xs text-slate-500">
                                Every DEBIT (Order placed) and CREDIT (Payment received) with running balance snapshot
                            </p>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="py-3 px-4">Date</th>
                                    <th className="py-3 px-4">Type</th>
                                    <th className="py-3 px-4">Particulars</th>
                                    <th className="py-3 px-4 text-right">Debit (Order)</th>
                                    <th className="py-3 px-4 text-right">Credit (Paid)</th>
                                    <th className="py-3 px-4 text-right">Running Balance</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {ledgerEntries.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-12 text-center text-slate-400">
                                            No ledger entries recorded yet for this retailer.
                                        </td>
                                    </tr>
                                ) : (
                                    ledgerEntries.map((entry) => {
                                        const isDebit = entry.type === 'DEBIT';
                                        const bal = Number(entry.balance_after || 0);
                                        return (
                                            <tr key={entry.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                                                    {entry.recorded_at
                                                        ? new Date(entry.recorded_at).toLocaleString('en-IN', {
                                                              day: '2-digit',
                                                              month: 'short',
                                                              year: 'numeric',
                                                              hour: '2-digit',
                                                              minute: '2-digit',
                                                          })
                                                        : '-'}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span
                                                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                                            isDebit
                                                                ? 'bg-rose-50 text-rose-600 border border-rose-200'
                                                                : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                                                        }`}
                                                    >
                                                        {entry.type}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <div className="font-semibold text-slate-900">{entry.description}</div>
                                                    {entry.order_id && (
                                                        <Link
                                                            href={`/admin/orders/${entry.order_id}`}
                                                            className="text-[11px] text-slate-500 hover:underline"
                                                        >
                                                            View Order {entry.order_number}
                                                        </Link>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4 text-right font-bold text-rose-600 tabular-nums whitespace-nowrap">
                                                    {isDebit ? `₹${formatInr(entry.amount)}` : '—'}
                                                </td>
                                                <td className="py-3 px-4 text-right font-bold text-emerald-600 tabular-nums whitespace-nowrap">
                                                    {!isDebit ? `₹${formatInr(entry.amount)}` : '—'}
                                                </td>
                                                <td className="py-3 px-4 text-right font-extrabold tabular-nums whitespace-nowrap">
                                                    <span
                                                        className={
                                                            bal > 0
                                                                ? 'text-rose-600'
                                                                : bal < 0
                                                                  ? 'text-emerald-600'
                                                                  : 'text-slate-700'
                                                        }
                                                    >
                                                        ₹{formatInr(Math.abs(bal))}{' '}
                                                        <span className="text-[10px] font-bold uppercase">
                                                            {bal > 0 ? 'Due' : bal < 0 ? 'Adv' : 'Settled'}
                                                        </span>
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Section 2: Custom MOQ Overrides */}
            {activeSection === 'moqs' && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200">
                        <h3 className="text-sm font-bold text-slate-900">Retailer-Specific MOQ & Price Overrides</h3>
                        <p className="text-xs text-slate-500">
                            Set custom minimum order quantities (and optional negotiated rates) for {retailer.shop_name}.
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="py-3 px-4">Product</th>
                                    <th className="py-3 px-4">Global MOQ</th>
                                    <th className="py-3 px-4">Global Price</th>
                                    <th className="py-3 px-4">Retailer MOQ</th>
                                    <th className="py-3 px-4">Custom Price (₹)</th>
                                    <th className="py-3 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {products.map((product) => (
                                    <MoqOverrideRow key={product.id} retailerId={retailer.id} product={product} />
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Section 3: Coin Transactions & Manual Bonus */}
            {activeSection === 'coins' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 h-fit">
                        <div className="flex items-center gap-2 mb-3">
                            <Gift className="w-4 h-4 text-amber-500" />
                            <h3 className="text-sm font-bold text-slate-900">Issue Manual Bonus Coins</h3>
                        </div>
                        <form onSubmit={handleBonusSubmit} className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Bonus Coins</label>
                                <input
                                    type="number"
                                    min="1"
                                    inputMode="numeric"
                                    value={bonusForm.data.coins}
                                    onChange={(e) => bonusForm.setData('coins', e.target.value)}
                                    placeholder="e.g. 50"
                                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    required
                                />
                                {bonusForm.errors.coins && (
                                    <p className="text-xs text-rose-600 mt-1">{bonusForm.errors.coins}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Reason / Note</label>
                                <input
                                    type="text"
                                    value={bonusForm.data.description}
                                    onChange={(e) => bonusForm.setData('description', e.target.value)}
                                    placeholder="e.g. Prompt cash settlement bonus"
                                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm focus:border-slate-900 focus:outline-none"
                                    required
                                />
                                {bonusForm.errors.description && (
                                    <p className="text-xs text-rose-600 mt-1">{bonusForm.errors.description}</p>
                                )}
                            </div>
                            <button
                                type="submit"
                                disabled={bonusForm.processing}
                                className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                            >
                                {bonusForm.processing ? 'Issuing...' : 'Issue Bonus Coins'}
                            </button>
                        </form>
                    </div>

                    <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-200">
                            <h3 className="text-sm font-bold text-slate-900">Coin Transaction History</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="py-3 px-4">Type</th>
                                        <th className="py-3 px-4">Description</th>
                                        <th className="py-3 px-4 text-right">Coins</th>
                                        <th className="py-3 px-4 text-right">Balance</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {coinTransactions.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="py-10 text-center text-slate-400">
                                                No coin transactions recorded yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        coinTransactions.map((tx) => (
                                            <tr key={tx.id}>
                                                <td className="py-3 px-4">
                                                    <span
                                                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                                            tx.type === 'EARNED'
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                : tx.type === 'BONUS'
                                                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                                                        }`}
                                                    >
                                                        {tx.type}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-slate-700">{tx.description}</td>
                                                <td
                                                    className={`py-3 px-4 text-right font-extrabold tabular-nums ${
                                                        tx.coins >= 0 ? 'text-amber-600' : 'text-rose-600'
                                                    }`}
                                                >
                                                    {tx.coins >= 0 ? `+${tx.coins}` : tx.coins}
                                                </td>
                                                <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                                                    {tx.balance_after}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function Show(props) {
    return (
        <AdminLayout
            title={`${props.retailer?.shop_name || 'Retailer'} — Khata Passbook`}
            subtitle="Running ledger entries, payment coins & custom MOQ configuration"
        >
            <Head title={`${props.retailer?.shop_name || 'Retailer'} Khata`} />
            <RetailerShowContent {...props} />
        </AdminLayout>
    );
}
