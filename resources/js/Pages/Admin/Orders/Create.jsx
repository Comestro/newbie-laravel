import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import {
    ArrowLeft,
    Check,
    MapPin,
    Minus,
    Package,
    Plus,
    Printer,
    Receipt,
    Search,
    ShoppingBag,
    Store,
    Trash2,
    X,
    Zap,
} from 'lucide-react';

export default function Create({
    retailers = [],
    products = [],
    statuses = [],
    paymentStatuses = ['PENDING', 'PAID'],
    paymentMethods = ['COD', 'ONLINE'],
}) {
    const [retailerQuery, setRetailerQuery] = useState('');
    const [retailerDropdownOpen, setRetailerDropdownOpen] = useState(false);
    const [productQuery, setProductQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [selectedVariantId, setSelectedVariantId] = useState('');
    const [qtyInput, setQtyInput] = useState(1);
    const productSearchRef = useRef(null);
    const qtyInputRef = useRef(null);

    const { data, setData, post, transform, processing, errors } = useForm({
        user_id: '',
        address_id: '',
        items: [],
        delivery_fee: 0,
        discount: 0,
        status: 'CONFIRMED',
        payment_status: 'PAID',
        payment_method: 'COD',
        admin_notes: '',
    });

    useEffect(() => {
        const onKeyDown = (e) => {
            if (
                e.key === '/' &&
                !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
            ) {
                e.preventDefault();
                productSearchRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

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

    const categories = useMemo(() => {
        const names = new Set();
        products.forEach((p) => {
            if (p.category_name) names.add(p.category_name);
        });
        return ['ALL', ...Array.from(names)];
    }, [products]);

    const filteredProducts = useMemo(() => {
        const q = productQuery.trim().toLowerCase();
        return products.filter((p) => {
            if (selectedCategory !== 'ALL' && p.category_name !== selectedCategory) {
                return false;
            }
            if (!q) return true;
            const productMatch = [p.name, p.brand, p.category_name]
                .filter(Boolean)
                .some((field) => field.toLowerCase().includes(q));
            const variantMatch = (p.variants || []).some((v) =>
                [v.variant_name, v.unit_size, v.sku]
                    .filter(Boolean)
                    .some((field) => field.toLowerCase().includes(q))
            );
            return productMatch || variantMatch;
        });
    }, [products, productQuery, selectedCategory]);

    const selectedVariant = useMemo(() => {
        if (!selectedProduct) return null;
        return (
            selectedProduct.variants?.find((v) => String(v.id) === String(selectedVariantId)) ||
            selectedProduct.variants?.[0] ||
            null
        );
    }, [selectedProduct, selectedVariantId]);

    const cartQtyByProduct = useMemo(() => {
        const map = {};
        data.items.forEach((item) => {
            if (item.product_id) {
                map[item.product_id] = (map[item.product_id] || 0) + item.quantity;
            }
        });
        return map;
    }, [data.items]);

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

    const openProductForAdd = (product) => {
        const variants = product.variants || [];
        if (variants.length === 0) return;
        const defaultVariant = variants.find((v) => Number(v.stock) > 0) || variants[0];
        setSelectedProduct(product);
        setSelectedVariantId(defaultVariant.id);
        setQtyInput(1);
        setTimeout(() => {
            qtyInputRef.current?.focus();
            qtyInputRef.current?.select();
        }, 20);
    };

    const addSelectedToBill = () => {
        if (!selectedProduct || !selectedVariant || Number(selectedVariant.stock) <= 0) return;
        const qty = Math.max(1, Math.min(Number(selectedVariant.stock), Number(qtyInput) || 1));
        const unitPrice = Number(selectedVariant.bulk_price ?? selectedVariant.retail_price ?? 0);

        setData((prev) => {
            const existingIndex = prev.items.findIndex(
                (item) => Number(item.variant_id) === Number(selectedVariant.id)
            );
            if (existingIndex !== -1) {
                const updated = [...prev.items];
                const nextQty = Math.min(
                    Number(selectedVariant.stock),
                    updated[existingIndex].quantity + qty
                );
                updated[existingIndex] = { ...updated[existingIndex], quantity: nextQty };
                return { ...prev, items: updated };
            }

            return {
                ...prev,
                items: [
                    ...prev.items,
                    {
                        product_id: selectedProduct.id,
                        variant_id: selectedVariant.id,
                        product_name: selectedProduct.name,
                        unit_size: selectedVariant.unit_size || selectedVariant.variant_name,
                        sku: selectedVariant.sku,
                        price: unitPrice,
                        stock: Number(selectedVariant.stock),
                        quantity: qty,
                    },
                ],
            };
        });

        setSelectedProduct(null);
        setSelectedVariantId('');
        setQtyInput(1);
        setProductQuery('');
        setTimeout(() => productSearchRef.current?.focus(), 20);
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

    const clearBill = () => {
        setData('items', []);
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
        post('/admin/orders');
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitBill(true);
    };

    const handleProductSearchKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const firstMatch = filteredProducts.find((p) =>
                (p.variants || []).some((v) => Number(v.stock) > 0)
            );
            if (firstMatch) {
                openProductForAdd(firstMatch);
            }
        }
    };

    return (
        <AdminLayout
            title="Quick Bill & POS"
            subtitle="Fast counter billing, instant invoice & order creation"
            headerActions={
                <Link
                    href="/admin/orders"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Orders List</span>
                </Link>
            }
        >
            <Head title="POS Billing - Admin Console" />

            <form
                onSubmit={handleSubmit}
                className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
            >
                {/* LEFT: POS Product Catalog (7 cols) */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
                    {/* Search + Category Bar */}
                    <div className="p-3.5 border-b border-slate-100 space-y-2.5 bg-slate-50/60">
                        <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                ref={productSearchRef}
                                type="text"
                                value={productQuery}
                                onChange={(e) => setProductQuery(e.target.value)}
                                onKeyDown={handleProductSearchKeyDown}
                                placeholder="Search product or SKU (press / to focus, Enter to select first match)..."
                                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:border-purple-500 focus:ring-purple-500"
                            />
                            {productQuery && (
                                <button
                                    type="button"
                                    onClick={() => setProductQuery('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                                        selectedCategory === cat
                                            ? 'bg-purple-600 text-white shadow-xs'
                                            : 'bg-white border border-slate-200 text-slate-600 hover:border-purple-300'
                                    }`}
                                >
                                    {cat === 'ALL' ? 'All Items' : cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* POS Product List (Compact Table) */}
                    <div className="max-h-[calc(100vh-230px)] overflow-y-auto">
                        {filteredProducts.length === 0 ? (
                            <div className="py-16 text-center text-slate-400">
                                <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                <p className="text-xs font-medium">No products match your search.</p>
                            </div>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="sticky top-0 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase z-10">
                                    <tr>
                                        <th className="py-2.5 px-3.5">Product</th>
                                        <th className="py-2.5 px-2">Variants</th>
                                        <th className="py-2.5 px-2">Stock</th>
                                        <th className="py-2.5 px-2 text-right">Rate</th>
                                        <th className="py-2.5 px-3.5 text-right">Select</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredProducts.map((product) => {
                                        const variants = product.variants || [];
                                        const totalStock = variants.reduce(
                                            (sum, v) => sum + Number(v.stock || 0),
                                            0
                                        );
                                        const prices = variants.map((v) =>
                                            Number(v.bulk_price ?? v.retail_price ?? 0)
                                        );
                                        const minPrice = Math.min(...prices);
                                        const maxPrice = Math.max(...prices);
                                        const isSelected = selectedProduct?.id === product.id;
                                        const qtyInBill = cartQtyByProduct[product.id] || 0;
                                        const outOfStock = totalStock <= 0;

                                        return (
                                            <tr
                                                key={product.id}
                                                onClick={() => !outOfStock && openProductForAdd(product)}
                                                className={`transition ${
                                                    outOfStock
                                                        ? 'bg-slate-50/70 opacity-55 cursor-not-allowed'
                                                        : isSelected
                                                        ? 'bg-purple-100/70 cursor-pointer'
                                                        : qtyInBill > 0
                                                        ? 'bg-purple-50/40 hover:bg-purple-50 cursor-pointer'
                                                        : 'hover:bg-slate-50 cursor-pointer'
                                                }`}
                                            >
                                                <td className="py-2.5 px-3.5">
                                                    <p className="font-semibold text-slate-900 leading-snug">
                                                        {product.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {product.brand ? `${product.brand} • ` : ''}
                                                        {product.category_name}
                                                    </p>
                                                </td>
                                                <td className="py-2.5 px-2 text-[11px] text-slate-600">
                                                    {variants.length > 1
                                                        ? `${variants.length} variants`
                                                        : variants[0]?.unit_size ||
                                                          variants[0]?.variant_name ||
                                                          '—'}
                                                </td>
                                                <td className="py-2.5 px-2">
                                                    <span
                                                        className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                                            outOfStock
                                                                ? 'bg-rose-100 text-rose-700'
                                                                : totalStock <= 5
                                                                ? 'bg-amber-100 text-amber-700'
                                                                : 'bg-emerald-50 text-emerald-700'
                                                        }`}
                                                    >
                                                        {outOfStock ? 'Out' : totalStock}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-2 text-right whitespace-nowrap font-bold text-slate-900">
                                                    {minPrice === maxPrice
                                                        ? `₹${minPrice.toFixed(0)}`
                                                        : `₹${minPrice.toFixed(0)}–₹${maxPrice.toFixed(0)}`}
                                                </td>
                                                <td className="py-2.5 px-3.5 text-right">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                                                            outOfStock
                                                                ? 'bg-slate-200 text-slate-400'
                                                                : isSelected
                                                                ? 'bg-purple-600 text-white'
                                                                : qtyInBill > 0
                                                                ? 'bg-purple-100 text-purple-700'
                                                                : 'bg-slate-100 text-slate-700'
                                                        }`}
                                                    >
                                                        {isSelected
                                                            ? 'Selected'
                                                            : qtyInBill > 0
                                                            ? `In Bill (${qtyInBill})`
                                                            : 'Select'}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* RIGHT: POS Receipt / Bill Panel (5 cols) */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col sticky top-4">
                    {/* Bill Header + Retailer Picker */}
                    <div className="p-3.5 bg-slate-900 text-white space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-purple-400" />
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
                                    <Store className="w-4 h-4 text-purple-400 shrink-0" />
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
                                <span className="text-[10px] font-semibold text-purple-300 shrink-0">
                                    {selectedRetailer ? 'Change' : 'Select'}
                                </span>
                            </button>

                            {retailerDropdownOpen && (
                                <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xl overflow-hidden">
                                    <div className="p-2 border-b border-slate-100 bg-slate-50">
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={retailerQuery}
                                                onChange={(e) => setRetailerQuery(e.target.value)}
                                                placeholder="Search shop, owner, phone..."
                                                autoFocus
                                                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-purple-500 focus:ring-purple-500"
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
                                                        className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-purple-50/70 transition ${
                                                            active ? 'bg-purple-50' : ''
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
                                                                <Check className="w-3.5 h-3.5 text-purple-600" />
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
                                <MapPin className="w-3 h-3 text-purple-400 shrink-0" />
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
                    <div className="px-4 py-3 flex-1 max-h-60 overflow-y-auto divide-y divide-slate-100">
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
                                            className="px-2 py-1 text-slate-600 hover:text-purple-700"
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
                                            className="px-2 py-1 text-slate-600 hover:text-purple-700"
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
                    <div className="p-4 bg-slate-50/90 border-t border-slate-200/80 space-y-3">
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
                                <span className="text-base text-purple-700 tabular-nums">
                                    ₹{grandTotal.toFixed(2)}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <button
                                type="submit"
                                disabled={processing || !data.user_id || data.items.length === 0}
                                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold shadow-xs transition"
                            >
                                <Printer className="w-4 h-4" />
                                <span>
                                    {processing
                                        ? 'Generating Bill...'
                                        : `Quick Bill & Print • ₹${grandTotal.toFixed(2)}`}
                                </span>
                            </button>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={processing || !data.user_id || data.items.length === 0}
                                    onClick={() => submitBill(false)}
                                    className="flex-1 py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:bg-slate-100 disabled:text-slate-400 text-slate-700 text-xs font-semibold transition"
                                >
                                    Save Order Only
                                </button>
                                {data.items.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={clearBill}
                                        className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </form>

            {/* Variant & Quantity Modal */}
            {selectedProduct && selectedVariant && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setSelectedProduct(null)}
                >
                    <div
                        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 bg-slate-50/70">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">
                                    {selectedProduct.name}
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    {selectedProduct.brand ? `${selectedProduct.brand} • ` : ''}
                                    {selectedProduct.category_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedProduct(null)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            {selectedProduct.variants.length > 1 ? (
                                <div>
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                                        Select Variant
                                    </label>
                                    <div className="flex flex-wrap gap-2">
                                        {selectedProduct.variants.map((v) => {
                                            const active = String(v.id) === String(selectedVariant.id);
                                            const out = Number(v.stock) <= 0;
                                            const vPrice = Number(v.bulk_price ?? v.retail_price ?? 0);
                                            return (
                                                <button
                                                    key={v.id}
                                                    type="button"
                                                    disabled={out}
                                                    onClick={() => {
                                                        setSelectedVariantId(v.id);
                                                        setQtyInput(1);
                                                        qtyInputRef.current?.focus();
                                                    }}
                                                    className={`px-3 py-2 rounded-xl border text-left text-xs transition ${
                                                        out
                                                            ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                                                            : active
                                                            ? 'border-purple-600 bg-purple-600 text-white font-semibold shadow-xs'
                                                            : 'border-slate-200 bg-white text-slate-700 hover:border-purple-400'
                                                    }`}
                                                >
                                                    <span>{v.unit_size || v.variant_name}</span>
                                                    <span className="ml-1.5 font-bold">
                                                        ₹{vPrice.toFixed(0)}
                                                    </span>
                                                    <span
                                                        className={`ml-1.5 text-[10px] ${
                                                            active ? 'text-purple-100' : 'text-slate-400'
                                                        }`}
                                                    >
                                                        ({out ? 'Out' : `${v.stock} left`})
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                                    <div>
                                        <p className="text-[11px] text-slate-500">Pack Size</p>
                                        <p className="font-semibold text-slate-900">
                                            {selectedVariant.unit_size || selectedVariant.variant_name}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[11px] text-slate-500">
                                            Stock: {selectedVariant.stock}
                                        </p>
                                        <p className="font-bold text-purple-700">
                                            ₹{Number(selectedVariant.bulk_price ?? selectedVariant.retail_price ?? 0).toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="flex items-end justify-between gap-4 pt-1">
                                <div className="flex-1">
                                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Quantity (Max {selectedVariant.stock})
                                    </label>
                                    <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setQtyInput((q) => Math.max(1, (Number(q) || 1) - 1))
                                            }
                                            className="px-3 py-2 text-slate-600 hover:bg-slate-50"
                                        >
                                            <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <input
                                            ref={qtyInputRef}
                                            type="number"
                                            min="1"
                                            max={selectedVariant.stock}
                                            value={qtyInput}
                                            onChange={(e) => setQtyInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    addSelectedToBill();
                                                } else if (e.key === 'Escape') {
                                                    setSelectedProduct(null);
                                                }
                                            }}
                                            className="w-20 text-center text-sm font-bold border-0 py-2 px-1 focus:ring-0"
                                        />
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setQtyInput((q) =>
                                                    Math.min(
                                                        Number(selectedVariant.stock),
                                                        (Number(q) || 1) + 1
                                                    )
                                                )
                                            }
                                            className="px-3 py-2 text-slate-600 hover:bg-slate-50"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="text-right">
                                    <p className="text-[11px] text-slate-500">Line Total</p>
                                    <p className="text-lg font-extrabold text-purple-700">
                                        ₹
                                        {(
                                            Number(
                                                selectedVariant.bulk_price ??
                                                    selectedVariant.retail_price ??
                                                    0
                                            ) * Math.max(1, Number(qtyInput) || 1)
                                        ).toFixed(2)}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedProduct(null)}
                                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={Number(selectedVariant.stock) <= 0}
                                onClick={addSelectedToBill}
                                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold shadow-xs transition"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add to Bill</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
