import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import RetailerLayout from '../../Layouts/RetailerLayout';
import { getOrderStatusClass } from '../../utils/orderStatus';
import {
    AlertTriangle,
    BookOpen,
    ChevronDown,
    ChevronUp,
    Coins,
    FileText,
    Minus,
    Package,
    Plus,
    Search,
    ShieldAlert,
    ShoppingBag,
    Sparkles,
    Zap,
} from 'lucide-react';

function formatInr(value) {
    return Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

export default function Dashboard({
    retailer = {},
    products = [],
    orders = [],
    ledgerEntries = [],
    coinTransactions = [],
    coinSettings = {},
    canPlaceOrder = false,
    kycStatus = 'PENDING',
}) {
    const { errors = {} } = usePage().props;
    const [quantities, setQuantities] = useState({});
    const [search, setSearch] = useState('');
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [activeTab, setActiveTab] = useState('orders');
    const [expandedOrderId, setExpandedOrderId] = useState(null);

    const orderPadRef = useRef(null);
    const belowFoldRef = useRef(null);

    useEffect(() => {
        const hash = (window.location.hash || '').replace('#', '');
        if (['orders', 'passbook', 'coins'].includes(hash)) {
            setActiveTab(hash);
            setTimeout(() => {
                belowFoldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 100);
        }
    }, []);

    const jumpToSection = (target) => {
        if (target === 'pad') {
            orderPadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }
        setActiveTab(target);
        belowFoldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return products;
        return products.filter(
            (p) =>
                (p.name || '').toLowerCase().includes(q) ||
                (p.sku || '').toLowerCase().includes(q) ||
                (p.category_name || '').toLowerCase().includes(q)
        );
    }, [products, search]);

    const getQty = (productId) => {
        const raw = quantities[productId];
        if (raw === undefined || raw === '') return 0;
        const parsed = parseInt(raw, 10);
        return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
    };

    const handleIncrement = (product) => {
        const current = getQty(product.id);
        const minQty = Math.max(1, Number(product.min_qty || 1));
        const nextQty = current === 0 ? minQty : current + 1;
        setQuantities((prev) => ({ ...prev, [product.id]: String(nextQty) }));
    };

    const handleDecrement = (product) => {
        const current = getQty(product.id);
        const minQty = Math.max(1, Number(product.min_qty || 1));
        if (current <= minQty) {
            setQuantities((prev) => {
                const next = { ...prev };
                delete next[product.id];
                return next;
            });
            return;
        }
        setQuantities((prev) => ({ ...prev, [product.id]: String(current - 1) }));
    };

    const handleDirectInput = (productId, rawVal) => {
        if (rawVal === '') {
            setQuantities((prev) => {
                const next = { ...prev };
                delete next[productId];
                return next;
            });
            return;
        }

        const cleaned = rawVal.replace(/[^\d]/g, '');
        if (cleaned === '' || cleaned === '0') {
            setQuantities((prev) => {
                const next = { ...prev };
                delete next[productId];
                return next;
            });
            return;
        }

        setQuantities((prev) => ({ ...prev, [productId]: cleaned }));
    };

    const selectedLines = useMemo(() => {
        return products
            .map((product) => {
                const qty = getQty(product.id);
                if (qty <= 0) return null;
                const minQty = Math.max(1, Number(product.min_qty || 1));
                const price = Number(product.price || 0);
                return {
                    product,
                    quantity: qty,
                    minQty,
                    belowMoq: qty < minQty,
                    lineTotal: Math.round(price * qty * 100) / 100,
                };
            })
            .filter(Boolean);
    }, [products, quantities]);

    const moqViolations = useMemo(() => selectedLines.filter((l) => l.belowMoq), [selectedLines]);
    const totalUnits = useMemo(() => selectedLines.reduce((sum, l) => sum + l.quantity, 0), [selectedLines]);
    const grandTotal = useMemo(
        () => Math.round(selectedLines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100,
        [selectedLines]
    );

    const handlePlaceOrder = (e) => {
        e.preventDefault();
        if (!canPlaceOrder || selectedLines.length === 0 || moqViolations.length > 0 || submitting) {
            return;
        }

        setSubmitting(true);
        router.post(
            route('retailer.orders.store'),
            {
                items: selectedLines.map((l) => ({
                    product_id: l.product.id,
                    quantity: l.quantity,
                })),
                notes: notes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setQuantities({});
                    setNotes('');
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const balanceStatus = retailer.balance_status || 'SETTLED';
    const balanceBadgeClass =
        balanceStatus === 'DUE'
            ? 'bg-rose-50 text-rose-600 border-rose-200'
            : balanceStatus === 'ADVANCE'
              ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
              : 'bg-slate-100 text-slate-700 border-slate-200';

    const balanceBadgeText =
        balanceStatus === 'DUE'
            ? `₹${formatInr(retailer.due_amount)} Due`
            : balanceStatus === 'ADVANCE'
              ? `₹${formatInr(retailer.advance_amount)} Advance`
              : '₹0.00 Settled';

    const firstServerError =
        errors.retailer ||
        errors.items ||
        Object.entries(errors).find(([key]) => key.startsWith('items.'))?.[1] ||
        null;

    return (
        <RetailerLayout>
            <Head title={`${retailer.shop_name || 'Retailer'} — Quick Order Pad`} />

            <div className="min-h-full flex flex-col">
                {/* 1. Sticky Top Bar */}
                <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3">
                    <div className="max-w-5xl mx-auto flex flex-col gap-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate font-sans">
                                    {retailer.shop_name || 'Retailer Quick Order Pad'}
                                </h1>
                                <p className="text-[11px] text-slate-500">
                                    Single-screen wholesale order pad • Orders debit Khata immediately
                                </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => jumpToSection('passbook')}
                                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-extrabold tabular-nums inline-flex items-center gap-1.5 cursor-pointer transition ${balanceBadgeClass}`}
                                >
                                    <BookOpen className="w-3.5 h-3.5" />
                                    <span>{balanceBadgeText}</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => jumpToSection('coins')}
                                    className="min-h-[38px] px-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-xs font-extrabold tabular-nums inline-flex items-center gap-1.5 cursor-pointer transition"
                                >
                                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                                    <span>{Number(retailer.coin_balance || 0).toLocaleString('en-IN')} Coins</span>
                                </button>
                            </div>
                        </div>

                        {/* Quick Jump Links */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            <button
                                type="button"
                                onClick={() => jumpToSection('pad')}
                                className="min-h-[36px] px-3 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Order Pad</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => jumpToSection('orders')}
                                className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>My Orders ({orders.length})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => jumpToSection('passbook')}
                                className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>Passbook / Dues</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => jumpToSection('coins')}
                                className="min-h-[36px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                                <Coins className="w-3.5 h-3.5 text-amber-500" />
                                <span>My Coins</span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* Main Content Container */}
                <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 space-y-8 pb-32">
                    {/* KYC Gate Banner */}
                    {!canPlaceOrder && (
                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-amber-900">
                                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
                                <span>
                                    Your KYC status is <strong>{kycStatus}</strong>. Wholesale ordering will unlock as soon
                                    as your account is verified.
                                </span>
                            </div>
                            <Link
                                href="/retailer/kyc"
                                className="min-h-[40px] px-4 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center shrink-0"
                            >
                                Check KYC Status
                            </Link>
                        </div>
                    )}

                    {firstServerError && (
                        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{firstServerError}</span>
                        </div>
                    )}

                    {/* 2. Inline Quick Order List */}
                    <section ref={orderPadRef} className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                                    Wholesale Catalog ({filteredProducts.length} items)
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Tap + from 0 to jump to MOQ, or type quantity directly
                                </p>
                            </div>

                            <div className="relative w-full sm:w-72">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Quick filter products..."
                                    className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                                />
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
                            {filteredProducts.length === 0 ? (
                                <div className="py-12 text-center text-sm text-slate-400">
                                    No active products available.
                                </div>
                            ) : (
                                filteredProducts.map((product) => {
                                    const qty = getQty(product.id);
                                    const minQty = Math.max(1, Number(product.min_qty || 1));
                                    const isInvalid = qty > 0 && qty < minQty;
                                    const lineTotal = Math.round(Number(product.price || 0) * qty * 100) / 100;

                                    return (
                                        <div
                                            key={product.id}
                                            className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                                                isInvalid
                                                    ? 'bg-rose-50/60'
                                                    : qty > 0
                                                      ? 'bg-emerald-50/35'
                                                      : 'hover:bg-slate-50/70'
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h3 className="text-sm font-bold text-slate-900">{product.name}</h3>
                                                    <span
                                                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border tabular-nums ${
                                                            product.is_custom_moq
                                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                : 'bg-slate-100 text-slate-700 border-slate-200'
                                                        }`}
                                                    >
                                                        MOQ: {minQty} {product.unit}
                                                    </span>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                                    <span className="font-extrabold text-slate-900 tabular-nums">
                                                        ₹{formatInr(product.price)} / {product.unit}
                                                    </span>
                                                    {product.sku && <span className="font-mono text-[11px]">{product.sku}</span>}
                                                    <span>{product.category_name}</span>
                                                </div>

                                                {isInvalid && (
                                                    <div className="flex items-center gap-2 text-xs font-bold text-rose-600 pt-0.5">
                                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                                        <span>
                                                            Minimum {minQty} {product.unit} required
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setQuantities((prev) => ({
                                                                    ...prev,
                                                                    [product.id]: String(minQty),
                                                                }))
                                                            }
                                                            className="underline text-slate-900 cursor-pointer"
                                                        >
                                                            Set to {minQty}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Right Controls: Stepper + Numeric Input + Line Total */}
                                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDecrement(product)}
                                                        disabled={qty === 0}
                                                        aria-label={`Decrease quantity for ${product.name}`}
                                                        className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-800 inline-flex items-center justify-center transition cursor-pointer"
                                                    >
                                                        <Minus className="w-4 h-4" />
                                                    </button>

                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        pattern="[0-9]*"
                                                        value={quantities[product.id] ?? ''}
                                                        placeholder="0"
                                                        onChange={(e) => handleDirectInput(product.id, e.target.value)}
                                                        aria-label={`Quantity for ${product.name}`}
                                                        className={`w-16 min-h-[44px] text-center rounded-xl border text-sm font-extrabold tabular-nums focus:outline-none ${
                                                            isInvalid
                                                                ? 'border-rose-400 bg-white text-rose-600'
                                                                : qty > 0
                                                                  ? 'border-emerald-500 bg-white text-slate-900'
                                                                  : 'border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-slate-900'
                                                        }`}
                                                    />

                                                    <button
                                                        type="button"
                                                        onClick={() => handleIncrement(product)}
                                                        aria-label={`Increase quantity for ${product.name}`}
                                                        className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center justify-center transition cursor-pointer"
                                                    >
                                                        <Plus className="w-4 h-4" />
                                                    </button>
                                                </div>

                                                <div className="w-24 text-right tabular-nums">
                                                    <span
                                                        className={`text-sm font-extrabold ${
                                                            qty > 0 ? 'text-slate-900' : 'text-slate-300'
                                                        }`}
                                                    >
                                                        ₹{formatInr(lineTotal)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </section>

                    {/* 3. Below-the-Fold Tabs */}
                    <section ref={belowFoldRef} className="space-y-4 pt-4 border-t border-slate-200">
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                            {[
                                { key: 'orders', label: `My Orders (${orders.length})`, icon: ShoppingBag },
                                { key: 'passbook', label: `Passbook / Dues (${ledgerEntries.length})`, icon: BookOpen },
                                { key: 'coins', label: `My Coins (${Number(retailer.coin_balance || 0)})`, icon: Coins },
                            ].map((tab) => {
                                const Icon = tab.icon;
                                const active = activeTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setActiveTab(tab.key)}
                                        className={`min-h-[44px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 transition cursor-pointer ${
                                            active
                                                ? 'bg-slate-900 text-white shadow-xs'
                                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                        }`}
                                    >
                                        <Icon
                                            className={`w-4 h-4 ${
                                                active
                                                    ? tab.key === 'coins'
                                                        ? 'text-amber-400'
                                                        : 'text-emerald-400'
                                                    : 'text-slate-400'
                                            }`}
                                        />
                                        <span>{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Tab 1: My Orders */}
                        {activeTab === 'orders' && (
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden divide-y divide-slate-100">
                                {orders.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-slate-400">
                                        No orders placed yet. Use the Quick Order Pad above!
                                    </div>
                                ) : (
                                    orders.map((order) => {
                                        const expanded = expandedOrderId === order.id;
                                        return (
                                            <div key={order.id} className="p-4">
                                                <div className="flex flex-wrap items-center justify-between gap-3">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                                                                {order.order_number}
                                                            </span>
                                                            <span
                                                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getOrderStatusClass(
                                                                    order.status
                                                                )}`}
                                                            >
                                                                {order.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                                                            {order.created_at
                                                                ? new Date(order.created_at).toLocaleString('en-IN', {
                                                                      day: '2-digit',
                                                                      month: 'short',
                                                                      year: 'numeric',
                                                                  })
                                                                : '-'}{' '}
                                                            • {order.items?.length || 0} items
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-3">
                                                        <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                                                            ₹{formatInr(order.total_amount)}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExpandedOrderId(expanded ? null : order.id)
                                                            }
                                                            className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <span>Items</span>
                                                            {expanded ? (
                                                                <ChevronUp className="w-3.5 h-3.5" />
                                                            ) : (
                                                                <ChevronDown className="w-3.5 h-3.5" />
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>

                                                {expanded && (
                                                    <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                                                        {(order.items || []).map((item) => (
                                                            <div
                                                                key={item.id}
                                                                className="flex items-center justify-between text-xs py-1"
                                                            >
                                                                <span className="font-semibold text-slate-800">
                                                                    {item.product_name}{' '}
                                                                    <span className="text-slate-400 font-normal">
                                                                        ({item.quantity} × {item.unit})
                                                                    </span>
                                                                </span>
                                                                <span className="font-bold text-slate-900 tabular-nums">
                                                                    ₹{formatInr(item.total)}
                                                                </span>
                                                            </div>
                                                        ))}
                                                        {order.has_invoice && (
                                                            <div className="pt-1">
                                                                <Link
                                                                    href={`/order-view/${order.id}/invoice`}
                                                                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                                                                >
                                                                    <FileText className="w-3.5 h-3.5" />
                                                                    <span>View Invoice</span>
                                                                </Link>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}

                        {/* Tab 2: Passbook / Dues */}
                        {activeTab === 'passbook' && (
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                                <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                                    <span className="text-xs font-bold text-slate-700">
                                        Khata Statement — Running Balance
                                    </span>
                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${balanceBadgeClass}`}>
                                        Current: {balanceBadgeText}
                                    </span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                            <tr>
                                                <th className="py-3 px-4">Date</th>
                                                <th className="py-3 px-4">Particulars</th>
                                                <th className="py-3 px-4 text-right">Debit (Order)</th>
                                                <th className="py-3 px-4 text-right">Credit (Paid)</th>
                                                <th className="py-3 px-4 text-right">Balance</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {ledgerEntries.length === 0 ? (
                                                <tr>
                                                    <td colSpan={5} className="py-10 text-center text-slate-400">
                                                        No Khata passbook entries yet.
                                                    </td>
                                                </tr>
                                            ) : (
                                                ledgerEntries.map((entry) => {
                                                    const isDebit = entry.type === 'DEBIT';
                                                    const bal = Number(entry.balance_after || 0);
                                                    return (
                                                        <tr key={entry.id}>
                                                            <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                                                                {entry.recorded_at
                                                                    ? new Date(entry.recorded_at).toLocaleDateString('en-IN', {
                                                                          day: '2-digit',
                                                                          month: 'short',
                                                                      })
                                                                    : '-'}
                                                            </td>
                                                            <td className="py-3 px-4 font-semibold text-slate-900">
                                                                {entry.description}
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
                                                                    <span className="text-[10px] uppercase">
                                                                        {bal > 0 ? 'Due' : bal < 0 ? 'Adv' : ''}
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

                        {/* Tab 3: My Coins */}
                        {activeTab === 'coins' && (
                            <div className="space-y-4">
                                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                                            <Sparkles className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-slate-900">
                                                Coins are earned on Cash & Payments Received
                                            </p>
                                            <p className="text-xs text-amber-900 tabular-nums">
                                                {coinSettings.is_active
                                                    ? `Earn ${coinSettings.coins_per_amount} coin(s) per ₹${coinSettings.amount_step} paid${
                                                          Number(coinSettings.cash_bonus_multiplier) > 1
                                                              ? ` • ${coinSettings.cash_bonus_multiplier}x bonus on Cash payments`
                                                              : ''
                                                      }`
                                                    : 'Coin rewards are currently paused.'}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-lg font-extrabold text-amber-700 tabular-nums shrink-0">
                                        {Number(retailer.coin_balance || 0).toLocaleString('en-IN')} Coins
                                    </span>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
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
                                                            No coin transactions yet. Pay your Khata dues in cash to earn
                                                            coins!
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
                                                            <td className="py-3 px-4 text-slate-800">{tx.description}</td>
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
                    </section>
                </div>

                {/* 4. Sticky Bottom Action Bar */}
                <div className="sticky bottom-0 z-30 bg-white border-t border-slate-200 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.12)] px-4 sm:px-6 py-3">
                    <form
                        onSubmit={handlePlaceOrder}
                        className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                        <div className="flex items-center justify-between sm:justify-start gap-4">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 tabular-nums">
                                    {selectedLines.length} {selectedLines.length === 1 ? 'item' : 'items'} • {totalUnits}{' '}
                                    units
                                </p>
                                <p className="text-lg font-extrabold text-slate-900 tabular-nums">
                                    ₹{formatInr(grandTotal)}
                                </p>
                            </div>

                            <input
                                type="text"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Delivery note (optional)..."
                                className="hidden md:block w-64 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                        </div>

                        <div className="flex items-center gap-2.5">
                            {moqViolations.length > 0 && (
                                <span className="text-xs font-bold text-rose-600">
                                    Fix {moqViolations.length} MOQ {moqViolations.length === 1 ? 'warning' : 'warnings'}
                                </span>
                            )}
                            <button
                                type="submit"
                                disabled={
                                    !canPlaceOrder ||
                                    selectedLines.length === 0 ||
                                    moqViolations.length > 0 ||
                                    submitting
                                }
                                className="flex-1 sm:flex-none min-h-[48px] px-6 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-bold shadow-xs transition cursor-pointer inline-flex items-center justify-center gap-2"
                            >
                                <Package className="w-4 h-4 text-emerald-400" />
                                <span>{submitting ? 'Placing Order...' : 'Place Order'}</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </RetailerLayout>
    );
}
