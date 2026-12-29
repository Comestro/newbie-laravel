import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import PosProductPicker from '../../../Components/Orders/PosProductPicker';
import { clearDraft, loadDraft, saveDraft } from '../../../utils/draftStorage';
import {
    ArrowLeft,
    Check,
    MapPin,
    Minus,
    Plus,
    Printer,
    Receipt,
    Search,
    ShoppingBag,
    Store,
    Trash2,
} from 'lucide-react';

export default function Create({
    retailers = [],
    products = [],
    paymentStatuses = ['PENDING', 'PAID'],
    paymentMethods = ['COD', 'ONLINE'],
}) {
    const DRAFT_KEY = 'newbie_admin_pos_draft';
    const [retailerQuery, setRetailerQuery] = useState('');
    const [retailerDropdownOpen, setRetailerDropdownOpen] = useState(false);

    const { data, setData, post, transform, processing, errors } = useForm(() =>
        loadDraft(DRAFT_KEY, {
            user_id: '',
            address_id: '',
            items: [],
            delivery_fee: 0,
            discount: 0,
            status: 'CONFIRMED',
            payment_status: 'PAID',
            payment_method: 'COD',
            admin_notes: '',
        })
    );

    // Debounce draft persistence so typing & rapid clicks stay instant
    useEffect(() => {
        const timer = setTimeout(() => {
            saveDraft(DRAFT_KEY, data);
        }, 250);
        return () => clearTimeout(timer);
    }, [data]);

    // Fast keyboard shortcuts: F2 / Alt+C = retailer picker, Ctrl/Cmd+Enter = submit bill
    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'F2' || (e.altKey && e.key.toLowerCase() === 'c')) {
                e.preventDefault();
                setRetailerDropdownOpen((o) => !o);
            } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                if (data.user_id && data.items.length > 0 && !processing) {
                    e.preventDefault();
                    submitBill(true);
                }
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [data.user_id, data.items.length, processing]);

    const selectedRetailer = useMemo(
        () => retailers.find((r) => String(r.id) === String(data.user_id)) || null,
        [retailers, data.user_id]
    );

    const filteredRetailers = useMemo(() => {
        const q = retailerQuery.trim().toLowerCase();
        if (!q) return retailers;
        return retailers.filter((r) =>
            [r.name, r.shop_name, r.phone, r.email]
                .filter(Boolean)
                .some((field) => field.toLowerCase().includes(q))
        );
    }, [retailers, retailerQuery]);

    const selectRetailer = (retailer) => {
        const defaultAddr =
            retailer.addresses?.find((a) => a.is_default) || retailer.addresses?.[0] || null;
        setData((prev) => ({
            ...prev,
            user_id: retailer.id,
            address_id: defaultAddr ? defaultAddr.id : '',
        }));
        setRetailerDropdownOpen(false);
        setRetailerQuery('');
    };

    const addItemToBill = (product, variant, qty) => {
        const unitPrice = Number(variant.bulk_price ?? variant.retail_price ?? 0);

        setData((prev) => {
            const existingIndex = prev.items.findIndex(
                (item) => Number(item.variant_id) === Number(variant.id)
            );
            if (existingIndex !== -1) {
                const updated = [...prev.items];
                const nextQty = Math.min(Number(variant.stock), updated[existingIndex].quantity + qty);
                updated[existingIndex] = { ...updated[existingIndex], quantity: nextQty };
                return { ...prev, items: updated };
            }

            return {
                ...prev,
                items: [
                    ...prev.items,
                    {
                        product_id: product.id,
                        variant_id: variant.id,
                        product_name: product.name,
                        unit_size: variant.unit_size || variant.variant_name,
                        sku: variant.sku,
                        price: unitPrice,
                        stock: Number(variant.stock),
                        quantity: qty,
                    },
                ],
            };
        });
    };

    const updateQty = (variantId, nextQty) => {
        setData((prev) => ({
            ...prev,
            items: prev.items.map((item) => {
                if (Number(item.variant_id) !== Number(variantId)) return item;
                const clamped = Math.max(1, Math.min(item.stock, Number(nextQty) || 1));
                return { ...item, quantity: clamped };
            }),
        }));
    };

    const removeItem = (variantId) => {
        setData((prev) => ({
            ...prev,
            items: prev.items.filter((item) => Number(item.variant_id) !== Number(variantId)),
        }));
    };

    const totalUnits = useMemo(
        () => data.items.reduce((sum, item) => sum + item.quantity, 0),
        [data.items]
    );
    const subtotal = useMemo(
        () => data.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
        [data.items]
    );
    const discount = Number(data.discount || 0);
    const grandTotal = Math.max(0, subtotal - discount);

    const submitBill = (quickBill = true) => {
        transform((current) => ({ ...current, quick_bill: quickBill }));
        post('/admin/orders', {
            onSuccess: () => clearDraft(DRAFT_KEY),
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitBill(true);
    };

    return (
        <AdminLayout
            title="Quick Bill & POS"
            subtitle="Fast counter billing, instant invoice & order creation"
        >
            <Head title="POS Billing - Admin Console" />

            <form
                onSubmit={handleSubmit}
                className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-152px)]"
            >
                {/* LEFT: Shared POS Product Picker */}
                <div className="lg:col-span-7 lg:h-full min-h-0">
                    <PosProductPicker
                        products={products}
                        items={data.items}
                        onAddItem={addItemToBill}
                    />
                </div>

                {/* RIGHT: POS Receipt / Bill Panel (5 cols) */}
                <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 overflow-hidden flex flex-col lg:h-full min-h-0">
                    {/* Bill Header + Retailer Picker */}
                    <div className="shrink-0 p-3.5 bg-slate-900 text-white space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-brand-500" />
                                <span className="text-xs font-bold uppercase tracking-wider">
                                    Current Bill
                                </span>
                            </div>
                            <span className="text-[11px] text-slate-300">
                                {data.items.length} items • {totalUnits} units
                            </span>
                        </div>

                        {/* Compact Retailer Selector */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setRetailerDropdownOpen((o) => !o)}
                                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-left transition"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <Store className="w-4 h-4 text-brand-500 shrink-0" />
                                    {selectedRetailer ? (
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-white truncate">
                                                {selectedRetailer.shop_name || selectedRetailer.name}
                                            </p>
                                            <p className="text-[10px] text-slate-300 truncate">
                                                {selectedRetailer.name}
                                                {selectedRetailer.phone ? ` • ${selectedRetailer.phone}` : ''}
                                            </p>
                                        </div>
                                    ) : (
                                        <span className="text-xs text-slate-300">
                                            Select Retailer / Customer...
                                        </span>
                                    )}
                                </div>
                                <span className="text-[10px] font-semibold text-brand-200 shrink-0">
                                    {selectedRetailer ? 'Change' : 'Select'}
                                </span>
                            </button>

                            {retailerDropdownOpen && (
                                <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white text-slate-900 rounded-xl border border-slate-200 overflow-hidden">
                                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={retailerQuery}
                                                onChange={(e) => setRetailerQuery(e.target.value)}
                                                placeholder="Search shop, owner, phone..."
                                                autoFocus
                                                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-brand-500 focus:ring-brand-500"
                                            />
                                        </div>
                                    </div>
                                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                                        {filteredRetailers.length === 0 ? (
                                            <p className="p-3 text-xs text-slate-400 text-center">
                                                No retailers found.
                                            </p>
                                        ) : (
                                            filteredRetailers.map((r) => {
                                                const active = String(data.user_id) === String(r.id);
                                                return (
                                                    <button
                                                        key={r.id}
                                                        type="button"
                                                        onClick={() => selectRetailer(r)}
                                                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-brand-50/70 transition ${
                                                            active ? 'bg-brand-50' : ''
                                                        }`}
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="text-xs font-bold text-slate-900 truncate">
                                                                {r.shop_name || r.name}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 truncate">
                                                                {r.name}
                                                                {r.phone ? ` • ${r.phone}` : ''}
                                                            </p>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            {r.kyc_status && (
                                                                <span
                                                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                                                        r.kyc_status === 'VERIFIED'
                                                                            ? 'bg-emerald-100 text-emerald-700'
                                                                            : r.kyc_status === 'PENDING'
                                                                            ? 'bg-amber-100 text-amber-700'
                                                                            : 'bg-rose-100 text-rose-700'
                                                                    }`}
                                                                >
                                                                    {r.kyc_status}
                                                                </span>
                                                            )}
                                                            {active && (
                                                                <Check className="w-3.5 h-3.5 text-brand-700" />
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {selectedRetailer && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                                <MapPin className="w-3 h-3 text-brand-500 shrink-0" />
                                {selectedRetailer.addresses?.length > 1 ? (
                                    <select
                                        value={data.address_id}
                                        onChange={(e) => setData('address_id', e.target.value)}
                                        className="w-full text-[11px] rounded-lg border border-slate-700 bg-slate-800 text-slate-200 py-1 px-2"
                                    >
                                        {selectedRetailer.addresses.map((addr) => (
                                            <option key={addr.id} value={addr.id}>
                                                [{addr.label || 'Address'}] {addr.line1}, {addr.city}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <span className="truncate">
                                        {selectedRetailer.addresses?.[0]
                                            ? `${selectedRetailer.addresses[0].line1}, ${selectedRetailer.addresses[0].city}`
                                            : selectedRetailer.shop_address || 'Shop address'}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    {(errors.user_id || errors.items) && (
                        <div className="px-3.5 py-2 bg-rose-50 border-b border-rose-100 text-xs text-rose-700 font-medium">
                            {errors.user_id || errors.items}
                        </div>
                    )}

                    {/* Bill Line Items */}
                    <div className="px-4 py-2.5 flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 max-h-60 lg:max-h-none">
                        {data.items.length === 0 ? (
                            <div className="py-10 text-center text-slate-400">
                                <ShoppingBag className="w-7 h-7 mx-auto mb-1.5 opacity-40" />
                                <p className="text-xs">Select a product on the left to add to bill</p>
                            </div>
                        ) : (
                            data.items.map((item) => (
                                <div
                                    key={item.variant_id}
                                    className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold text-slate-900 truncate">
                                            {item.product_name}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {item.unit_size} • ₹{item.price.toFixed(2)}
                                        </p>
                                    </div>

                                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                item.quantity <= 1
                                                    ? removeItem(item.variant_id)
                                                    : updateQty(item.variant_id, item.quantity - 1)
                                            }
                                            className="px-2 py-1 text-slate-600 hover:text-brand-800"
                                        >
                                            <Minus className="w-3 h-3" />
                                        </button>
                                        <input
                                            type="number"
                                            min="1"
                                            max={item.stock}
                                            value={item.quantity}
                                            onChange={(e) =>
                                                updateQty(item.variant_id, e.target.value)
                                            }
                                            className="w-10 text-center text-xs font-bold bg-transparent border-0 py-0.5 px-0 focus:ring-0 tabular-nums"
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateQty(item.variant_id, item.quantity + 1)
                                            }
                                            className="px-2 py-1 text-slate-600 hover:text-brand-800"
                                        >
                                            <Plus className="w-3 h-3" />
                                        </button>
                                    </div>

                                    <div className="text-right shrink-0 min-w-[72px]">
                                        <p className="text-xs font-bold text-slate-900 tabular-nums">
                                            ₹{(item.price * item.quantity).toFixed(2)}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => removeItem(item.variant_id)}
                                        className="p-1 text-slate-400 hover:text-rose-600 shrink-0 transition"
                                        title="Remove"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Billing Adjustments & Payment Controls */}
                    <div className="shrink-0 p-3.5 bg-slate-50/90 border-t border-slate-200/80 space-y-2.5">
                        <div className="grid grid-cols-3 gap-2.5">
                            <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                                    Method
                                </label>
                                <select
                                    value={data.payment_method}
                                    onChange={(e) => setData('payment_method', e.target.value)}
                                    className="w-full text-xs rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-slate-800"
                                >
                                    {paymentMethods.map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                                    Payment
                                </label>
                                <select
                                    value={data.payment_status}
                                    onChange={(e) => setData('payment_status', e.target.value)}
                                    className="w-full text-xs rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 text-slate-800"
                                >
                                    {paymentStatuses.map((p) => (
                                        <option key={p} value={p}>
                                            {p}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                                    Discount (₹)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={data.discount}
                                    onChange={(e) => setData('discount', e.target.value)}
                                    className="w-full text-xs rounded-lg border border-slate-200 bg-white py-1.5 px-2.5 tabular-nums"
                                />
                            </div>
                        </div>

                        <input
                            type="text"
                            value={data.admin_notes}
                            onChange={(e) => setData('admin_notes', e.target.value)}
                            placeholder="Optional bill note..."
                            className="w-full text-xs rounded-lg border border-slate-200 bg-white py-1.5 px-2.5"
                        />

                        {/* Receipt Totals */}
                        <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1.5 text-xs">
                            <div className="flex justify-between text-slate-600">
                                <span>Subtotal</span>
                                <span className="tabular-nums font-medium">₹{subtotal.toFixed(2)}</span>
                            </div>
                            {discount > 0 && (
                                <div className="flex justify-between text-emerald-600 font-medium">
                                    <span>Discount</span>
                                    <span className="tabular-nums">-₹{discount.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center text-sm font-extrabold text-slate-900 pt-1.5 border-t border-dashed border-slate-200">
                                <span>Grand Total</span>
                                <span className="text-base text-brand-800 tabular-nums">
                                    ₹{grandTotal.toFixed(2)}
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {data.items.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('items', []);
                                        clearDraft(DRAFT_KEY);
                                    }}
                                    className="px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition"
                                >
                                    Clear
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={processing || !data.user_id || data.items.length === 0}
                                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-brand-700 hover:bg-brand-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition"
                            >
                                <Printer className="w-4 h-4" />
                                <span>
                                    {processing
                                        ? 'Generating Bill...'
                                        : `Quick Bill & Print • ₹${grandTotal.toFixed(2)}`}
                                </span>
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </AdminLayout>
    );
}
