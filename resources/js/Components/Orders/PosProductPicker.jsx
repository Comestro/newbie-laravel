import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Package, Plus, Search, X } from 'lucide-react';

export default function PosProductPicker({
    products = [],
    items = [],
    onAddItem,
    showStock = true,
    accent = 'purple',
}) {
    const isEmerald = accent === 'emerald';
    const [productQuery, setProductQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [variantQtys, setVariantQtys] = useState({});

    const productSearchRef = useRef(null);
    const firstQtyRef = useRef(null);

    useEffect(() => {
        // Focus product search immediately on mount for rapid counter billing
        productSearchRef.current?.focus();

        const onKeyDown = (e) => {
            if (
                e.key === '/' &&
                !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
            ) {
                e.preventDefault();
                productSearchRef.current?.focus();
            } else if (e.key === 'Escape' && selectedProduct) {
                setSelectedProduct(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedProduct]);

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

    const cartQtyByProduct = useMemo(() => {
        const map = {};
        items.forEach((item) => {
            if (item.product_id) {
                map[item.product_id] = (map[item.product_id] || 0) + item.quantity;
            }
        });
        return map;
    }, [items]);

    const openProductForAdd = (product) => {
        const variants = product.variants || [];
        if (variants.length === 0) return;

        // Instant 1-click add for single-variant products (no modal friction!)
        if (variants.length === 1) {
            const v = variants[0];
            if (!showStock || Number(v.stock) > 0) {
                onAddItem(product, v, 1);
                setProductQuery('');
                productSearchRef.current?.focus();
            }
            return;
        }

        const initialQtys = {};
        variants.forEach((v) => {
            initialQtys[v.id] = 0;
        });

        setSelectedProduct(product);
        setVariantQtys(initialQtys);
        setTimeout(() => {
            firstQtyRef.current?.focus();
            firstQtyRef.current?.select();
        }, 20);
    };

    const handleProductSearchKeyDown = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const firstMatch = showStock
                ? filteredProducts.find((p) => (p.variants || []).some((v) => Number(v.stock) > 0))
                : filteredProducts[0];
            if (firstMatch) {
                openProductForAdd(firstMatch);
            }
        }
    };

    const setVariantQty = (variant, nextVal) => {
        const parsed = Number(nextVal);
        let clamped = Number.isNaN(parsed) ? 0 : Math.max(0, parsed);
        if (showStock) {
            clamped = Math.min(Number(variant.stock || 0), clamped);
        }
        setVariantQtys((prev) => ({ ...prev, [variant.id]: clamped }));
    };

    const selectedEntries = useMemo(() => {
        if (!selectedProduct) return [];
        return (selectedProduct.variants || [])
            .map((v) => ({
                variant: v,
                qty: Number(variantQtys[v.id] || 0),
                price: Number(v.bulk_price ?? v.retail_price ?? 0),
            }))
            .filter((entry) => entry.qty > 0 && (!showStock || Number(entry.variant.stock) > 0));
    }, [selectedProduct, variantQtys, showStock]);

    const modalTotal = useMemo(
        () => selectedEntries.reduce((sum, e) => sum + e.price * e.qty, 0),
        [selectedEntries]
    );

    const confirmAdd = () => {
        if (!selectedProduct || selectedEntries.length === 0) return;
        selectedEntries.forEach(({ variant, qty }) => {
            onAddItem(selectedProduct, variant, qty);
        });
        setSelectedProduct(null);
        setVariantQtys({});
        setProductQuery('');
        setTimeout(() => productSearchRef.current?.focus(), 20);
    };

    return (
        <>
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col lg:h-full">
                {/* Search + Category Bar */}
                <div className="shrink-0 p-3.5 border-b border-slate-200 space-y-2.5 bg-slate-50/60">
                    <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            ref={productSearchRef}
                            type="text"
                            value={productQuery}
                            onChange={(e) => setProductQuery(e.target.value)}
                            onKeyDown={handleProductSearchKeyDown}
                            placeholder="Search product / SKU (Enter = instant add, / = focus)..."
                            className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:border-brand-700 focus:outline-none"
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
                                className={`shrink-0 px-3 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                    selectedCategory === cat
                                        ? (isEmerald ? 'bg-emerald-600 text-white' : 'bg-brand-700 text-white')
                                        : (isEmerald ? 'bg-white border border-slate-200 text-slate-600 hover:border-emerald-300' : 'bg-white border border-slate-200 text-slate-600 hover:border-brand-300')
                                }`}
                            >
                                {cat === 'ALL' ? 'All Items' : cat}
                            </button>
                        ))}
                    </div>
                </div>

                {/* POS Product List (Compact Table) */}
                <div className="flex-1 min-h-0 overflow-y-auto max-h-[55vh] lg:max-h-none">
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
                                    {showStock && <th className="py-2.5 px-2">Stock</th>}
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
                                    const outOfStock = showStock && totalStock <= 0;

                                    return (
                                        <tr
                                            key={product.id}
                                            onClick={() => !outOfStock && openProductForAdd(product)}
                                            className={`transition ${
                                                outOfStock
                                                    ? 'bg-slate-50/70 opacity-55 cursor-not-allowed'
                                                    : isSelected
                                                    ? 'bg-brand-100/70 cursor-pointer'
                                                    : qtyInBill > 0
                                                    ? 'bg-brand-50/60 hover:bg-brand-50 cursor-pointer'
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
                                            {showStock && (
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
                                            )}
                                            <td className="py-2.5 px-2 text-right whitespace-nowrap font-bold text-slate-900 tabular-nums">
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
                                                            ? 'bg-brand-700 text-white'
                                                            : qtyInBill > 0
                                                            ? 'bg-brand-100 text-brand-800'
                                                            : variants.length === 1
                                                            ? 'bg-brand-50 text-brand-700 border border-brand-200'
                                                            : 'bg-slate-100 text-slate-700'
                                                    }`}
                                                >
                                                    {isSelected
                                                        ? 'Selected'
                                                        : qtyInBill > 0
                                                        ? (variants.length === 1 ? `+1 (${qtyInBill})` : `In Bill (${qtyInBill})`)
                                                        : (variants.length === 1 ? '+ Add' : 'Variants')}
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

            {/* Multi-Variant & Quantity Modal */}
            {selectedProduct && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
                    onClick={() => setSelectedProduct(null)}
                >
                    <div
                        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden"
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

                        <div className="p-4 max-h-80 overflow-y-auto divide-y divide-slate-100">
                            {(selectedProduct.variants || []).map((v, idx) => {
                                const out = showStock && Number(v.stock) <= 0;
                                const vPrice = Number(v.bulk_price ?? v.retail_price ?? 0);
                                const qty = Number(variantQtys[v.id] || 0);
                                const firstInStockIdx = showStock
                                    ? (selectedProduct.variants || []).findIndex((item) => Number(item.stock) > 0)
                                    : 0;

                                return (
                                    <div
                                        key={v.id}
                                        className={`py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 ${
                                            out ? 'opacity-50' : ''
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-slate-900">
                                                {v.unit_size || v.variant_name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                <span
                                                    className={`font-bold ${
                                                        isEmerald ? 'text-emerald-700' : 'text-brand-800'
                                                    }`}
                                                >
                                                    ₹{vPrice.toFixed(2)}
                                                </span>
                                                {out
                                                    ? ' • Out of stock'
                                                    : showStock
                                                    ? ` • ${v.stock} in stock`
                                                    : ''}
                                            </p>
                                        </div>

                                        <div className="inline-flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden shrink-0">
                                            <button
                                                type="button"
                                                disabled={out || qty <= 0}
                                                onClick={() => setVariantQty(v, qty - 1)}
                                                className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                            >
                                                <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <input
                                                ref={idx === firstInStockIdx ? firstQtyRef : undefined}
                                                type="number"
                                                min="0"
                                                max={showStock ? v.stock : undefined}
                                                disabled={out}
                                                value={qty}
                                                onChange={(e) => setVariantQty(v, e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        confirmAdd();
                                                    } else if (e.key === 'Escape') {
                                                        setSelectedProduct(null);
                                                    }
                                                }}
                                                className="w-14 text-center text-xs font-bold border-0 py-1.5 px-1 focus:ring-0 tabular-nums"
                                            />
                                            <button
                                                type="button"
                                                disabled={out || (showStock && qty >= Number(v.stock))}
                                                onClick={() => setVariantQty(v, qty + 1)}
                                                className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="w-20 text-right shrink-0">
                                            <p className="text-xs font-bold text-slate-900 tabular-nums">
                                                ₹{(vPrice * qty).toFixed(2)}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[10px] uppercase font-semibold text-slate-500">
                                    Selected Total ({selectedEntries.length} variants)
                                </p>
                                <p
                                    className={`text-base font-extrabold tabular-nums ${
                                        isEmerald ? 'text-emerald-700' : 'text-brand-800'
                                    }`}
                                >
                                    ₹{modalTotal.toFixed(2)}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedProduct(null)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={selectedEntries.length === 0}
                                    onClick={confirmAdd}
                                    className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-lg disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition cursor-pointer ${
                                        isEmerald
                                            ? 'bg-emerald-600 hover:bg-emerald-700'
                                            : 'bg-brand-700 hover:bg-brand-800'
                                    }`}
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Add to Bill</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

