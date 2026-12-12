import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm, usePage } from '@inertiajs/react';
import { Banknote, Building2, Coins, CreditCard, Smartphone, Sparkles, X } from 'lucide-react';

const PAYMENT_METHODS = [
    { value: 'CASH', label: 'Cash', icon: Banknote },
    { value: 'UPI', label: 'UPI', icon: Smartphone },
    { value: 'BANK_TRANSFER', label: 'Bank', icon: Building2 },
    { value: 'CARD', label: 'Card', icon: CreditCard },
];

function formatInr(value) {
    return Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

function previewCoins(amount, method, coinSettings) {
    const amt = Number(amount);
    if (!coinSettings?.is_active || !Number.isFinite(amt) || amt <= 0) {
        return { earned: 0, cashBonus: 0, milestoneBonus: 0, total: 0 };
    }

    const step = Number(coinSettings.amount_step || 100);
    const per = Number(coinSettings.coins_per_amount || 0);
    const earned = step > 0 && per > 0 ? Math.floor(amt / step) * per : 0;

    let cashBonus = 0;
    const multiplier = Number(coinSettings.cash_bonus_multiplier || 1);
    if (method === 'CASH' && multiplier > 1 && earned > 0) {
        cashBonus = Math.max(0, Math.floor(earned * multiplier) - earned);
    }

    let milestoneBonus = 0;
    const milestoneAmt = Number(coinSettings.milestone_amount || 0);
    const milestoneCoins = Number(coinSettings.milestone_bonus_coins || 0);
    if (milestoneAmt > 0 && amt >= milestoneAmt && milestoneCoins > 0) {
        milestoneBonus = milestoneCoins;
    }

    return {
        earned,
        cashBonus,
        milestoneBonus,
        total: earned + cashBonus + milestoneBonus,
    };
}

export default function RecordCashPaymentModal({ isOpen, onClose, initialRetailerId = '' }) {
    const { adminQuickPay } = usePage().props;
    const retailers = adminQuickPay?.retailers || [];
    const coinSettings = adminQuickPay?.coinSettings || {};
    const [searchQuery, setSearchQuery] = useState('');

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        retailer_profile_id: initialRetailerId ? String(initialRetailerId) : '',
        amount: '',
        method: 'CASH',
        reference_number: '',
        notes: '',
    });

    const selectedRetailer = useMemo(
        () => retailers.find((r) => String(r.id) === String(data.retailer_profile_id)) || null,
        [retailers, data.retailer_profile_id]
    );

    const filteredRetailers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return retailers;
        return retailers.filter(
            (r) =>
                (r.shop_name || '').toLowerCase().includes(q) ||
                (r.owner_name || '').toLowerCase().includes(q) ||
                (r.phone || '').toLowerCase().includes(q)
        );
    }, [retailers, searchQuery]);

    useEffect(() => {
        if (!isOpen) return;
        clearErrors();
        setSearchQuery('');
        const targetId = initialRetailerId ? String(initialRetailerId) : '';
        const target = retailers.find((r) => String(r.id) === targetId);
        const suggested = target && Number(target.current_balance) > 0 ? String(Number(target.current_balance)) : '';

        setData({
            retailer_profile_id: targetId,
            amount: suggested,
            method: 'CASH',
            reference_number: '',
            notes: '',
        });
    }, [isOpen, initialRetailerId]);

    const handleSelectRetailer = (nextId) => {
        const nextRetailer = retailers.find((r) => String(r.id) === String(nextId));
        const suggested =
            nextRetailer && Number(nextRetailer.current_balance) > 0
                ? String(Number(nextRetailer.current_balance))
                : '';

        setData((prev) => ({
            ...prev,
            retailer_profile_id: String(nextId),
            amount: suggested,
        }));
    };

    const coinPreview = useMemo(
        () => previewCoins(data.amount, data.method, coinSettings),
        [data.amount, data.method, coinSettings]
    );

    const projectedBalance = useMemo(() => {
        if (!selectedRetailer) return null;
        const current = Number(selectedRetailer.current_balance || 0);
        const amt = Number(data.amount || 0);
        if (!Number.isFinite(amt) || amt <= 0) return current;
        return Math.round((current - amt) * 100) / 100;
    }, [selectedRetailer, data.amount]);

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('admin.payments.store'), {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                            <Banknote className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Record Cash Payment</h2>
                            <p className="text-xs text-slate-500">Credits Khata ledger & awards payment coins</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                        aria-label="Close modal"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {/* Retailer Picker */}
                    <div className="space-y-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                            Retailer Account
                        </label>
                        {!initialRetailerId && retailers.length > 6 && (
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter by shop name or phone..."
                                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-slate-900 focus:outline-none"
                            />
                        )}
                        <select
                            value={data.retailer_profile_id}
                            onChange={(e) => handleSelectRetailer(e.target.value)}
                            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                            required
                        >
                            <option value="">Select a retailer...</option>
                            {filteredRetailers.map((r) => {
                                const bal = Number(r.current_balance || 0);
                                const tag =
                                    bal > 0
                                        ? `₹${formatInr(bal)} Due`
                                        : bal < 0
                                          ? `₹${formatInr(Math.abs(bal))} Advance`
                                          : 'Settled';
                                return (
                                    <option key={r.id} value={r.id}>
                                        {r.shop_name} ({tag})
                                    </option>
                                );
                            })}
                        </select>
                        {errors.retailer_profile_id && (
                            <p className="text-xs font-medium text-rose-600">{errors.retailer_profile_id}</p>
                        )}
                    </div>

                    {/* Selected Retailer Live Khata Snapshot */}
                    {selectedRetailer && (
                        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <div>
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    Current Khata
                                </span>
                                <p
                                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                                        Number(selectedRetailer.current_balance) > 0
                                            ? 'text-rose-600'
                                            : Number(selectedRetailer.current_balance) < 0
                                              ? 'text-emerald-600'
                                              : 'text-slate-700'
                                    }`}
                                >
                                    {Number(selectedRetailer.current_balance) > 0
                                        ? `₹${formatInr(selectedRetailer.current_balance)} Due`
                                        : Number(selectedRetailer.current_balance) < 0
                                          ? `₹${formatInr(Math.abs(selectedRetailer.current_balance))} Advance`
                                          : '₹0.00 Settled'}
                                </p>
                            </div>
                            <div className="text-right">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    After This Payment
                                </span>
                                <p
                                    className={`text-sm font-bold tabular-nums mt-0.5 ${
                                        projectedBalance > 0
                                            ? 'text-rose-600'
                                            : projectedBalance < 0
                                              ? 'text-emerald-600'
                                              : 'text-emerald-600'
                                    }`}
                                >
                                    {projectedBalance > 0
                                        ? `₹${formatInr(projectedBalance)} Due`
                                        : projectedBalance < 0
                                          ? `₹${formatInr(Math.abs(projectedBalance))} Advance`
                                          : '₹0.00 Settled'}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Payment Method (Cash-First) */}
                    <div className="space-y-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                            Payment Method (Cash-First)
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {PAYMENT_METHODS.map((pm) => {
                                const Icon = pm.icon;
                                const active = data.method === pm.value;
                                return (
                                    <button
                                        key={pm.value}
                                        type="button"
                                        onClick={() => setData('method', pm.value)}
                                        className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                            active
                                                ? pm.value === 'CASH'
                                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                                    : 'bg-slate-900 border-slate-900 text-white shadow-xs'
                                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        <Icon className="w-4 h-4 shrink-0" />
                                        <span>{pm.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {errors.method && <p className="text-xs font-medium text-rose-600">{errors.method}</p>}
                    </div>

                    {/* Amount Input with Auto-Suggested Due & Partial/Overpayment Support */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                                Amount Received (₹)
                            </label>
                            {selectedRetailer && Number(selectedRetailer.current_balance) > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setData('amount', String(Number(selectedRetailer.current_balance)))}
                                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer tabular-nums"
                                >
                                    Fill Full Due (₹{formatInr(selectedRetailer.current_balance)})
                                </button>
                            )}
                        </div>
                        <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400">
                                ₹
                            </span>
                            <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                inputMode="decimal"
                                value={data.amount}
                                onChange={(e) => setData('amount', e.target.value)}
                                placeholder="0.00"
                                className="w-full min-h-[48px] pl-8 pr-4 rounded-xl border border-slate-300 bg-white text-lg font-bold text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                                required
                            />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {[500, 1000, 2000, 5000].map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setData('amount', String(preset))}
                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold tabular-nums transition cursor-pointer"
                                >
                                    ₹{preset.toLocaleString('en-IN')}
                                </button>
                            ))}
                        </div>
                        {errors.amount && <p className="text-xs font-medium text-rose-600">{errors.amount}</p>}
                    </div>

                    {/* Live Coin Reward Preview */}
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                                <Coins className="w-4 h-4" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-slate-900 flex items-center gap-1">
                                    <span>Live Coin Reward Preview</span>
                                    {coinPreview.cashBonus > 0 && (
                                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                            <Sparkles className="w-2.5 h-2.5" /> Cash Bonus
                                        </span>
                                    )}
                                </p>
                                <p className="text-[11px] text-slate-600 tabular-nums">
                                    Base: {coinPreview.earned}
                                    {coinPreview.cashBonus > 0 ? ` + Cash Bonus: ${coinPreview.cashBonus}` : ''}
                                    {coinPreview.milestoneBonus > 0 ? ` + Milestone: ${coinPreview.milestoneBonus}` : ''}
                                </p>
                            </div>
                        </div>
                        <div className="text-right shrink-0">
                            <span className="text-lg font-extrabold text-amber-600 tabular-nums">
                                +{coinPreview.total}
                            </span>
                            <span className="block text-[10px] font-semibold text-amber-700 uppercase">Coins</span>
                        </div>
                    </div>

                    {/* Reference & Notes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {data.method !== 'CASH' && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Reference / UTR #
                                </label>
                                <input
                                    type="text"
                                    value={data.reference_number}
                                    onChange={(e) => setData('reference_number', e.target.value)}
                                    placeholder="Optional UTR / Ref"
                                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                                />
                            </div>
                        )}
                        <div className={data.method === 'CASH' ? 'sm:col-span-2' : ''}>
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                                Notes (Optional)
                            </label>
                            <input
                                type="text"
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                                placeholder="e.g. Collected at shop counter"
                                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={onClose}
                            className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="min-h-[44px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold shadow-xs transition cursor-pointer"
                        >
                            {processing ? 'Recording...' : 'Record Payment'}
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
