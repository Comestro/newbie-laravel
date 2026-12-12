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

        const initialQtys = {};
        variants.forEach((v) => {
            initialQtys[v.id] = variants.length === 1 && Number(v.stock) > 0 ? 1 : 0;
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
            const firstMatch = filteredProducts.find((p) =>
                (p.variants || []).some((v) => Number(v.stock) > 0)
            );
            if (firstMatch) {
                openProductForAdd(firstMatch);
            }
        }
    };

    const setVariantQty = (variant, nextVal) => {
        const maxStock = Number(variant.stock || 0);
        const parsed = Number(nextVal);
        const clamped = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(maxStock, parsed));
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
            .filter((entry) => entry.qty > 0 && Number(entry.variant.stock) > 0);
    }, [selectedProduct, variantQtys]);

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
            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-xs overflow-hidden flex flex-col lg:h-full">
                {/* Search + Category Bar */}
                <div className="shrink-0 p-3.5 border-b border-[#EFE9DE] space-y-2.5 bg-[#FAF7F2]">
                    <div className="relative">
                        <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            ref={productSearchRef}
                            type="text"
                            value={productQuery}
                            onChange={(e) => setProductQuery(e.target.value)}
                            onKeyDown={handleProductSearchKeyDown}
                            placeholder="Search product or SKU (press / to focus, Enter to select first match)..."
                            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-[#E6DFD3] bg-white focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] focus:outline-none"
                        />
                        {productQuery && (
                            <button
                                type="button"
                                onClick={() => setProductQuery('')}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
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
                                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                                    selectedCategory === cat
                                        ? 'bg-[#14532D] text-white shadow-xs'
                                        : 'bg-white border border-[#E6DFD3] text-stone-600 hover:border-[#14532D]/40'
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
                        <div className="py-16 text-center text-stone-400">
                            <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p className="text-xs font-medium">No products match your search.</p>
                        </div>
                    ) : (
                        <table className="w-full text-left text-xs">
                            <thead className="sticky top-0 bg-[#FAF7F2] border-b border-[#EFE9DE] text-[10px] font-bold text-stone-500 uppercase z-10">
                                <tr>
                                    <th className="py-2.5 px-3.5">Product</th>
                                    <th className="py-2.5 px-2">Variants</th>
                                    {showStock && <th className="py-2.5 px-2">Stock</th>}
                                    <th className="py-2.5 px-2 text-right">Rate</th>
                                    <th className="py-2.5 px-3.5 text-right">Select</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE9DE]">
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
                                                    ? 'bg-[#FAF7F2]/70 opacity-55 cursor-not-allowed'
                                                    : isSelected
                                                    ? 'bg-[#D5E8DC]/70 cursor-pointer'
                                                    : qtyInBill > 0
                                                    ? 'bg-[#EDF5F0] hover:bg-[#D5E8DC]/40 cursor-pointer'
                                                    : 'hover:bg-[#FAF7F2] cursor-pointer'
                                            }`}
                                        >
                                            <td className="py-2.5 px-3.5">
                                                <p className="font-semibold text-stone-900 leading-snug">
                                                    {product.name}
                                                </p>
                                                <p className="text-[11px] text-stone-500">
                                                    {product.brand ? `${product.brand} • ` : ''}
                                                    {product.category_name}
                                                </p>
                                            </td>
                                            <td className="py-2.5 px-2 text-[11px] text-stone-600">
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
                                                                ? 'bg-amber-100 text-amber-800'
                                                                : 'bg-[#EDF5F0] text-[#14532D]'
                                                        }`}
                                                    >
                                                        {outOfStock ? 'Out' : totalStock}
                                                    </span>
                                                </td>
                                            )}
                                            <td className="py-2.5 px-2 text-right whitespace-nowrap font-bold text-stone-900 tabular-nums">
                                                {minPrice === maxPrice
                                                    ? `₹${minPrice.toFixed(0)}`
                                                    : `₹${minPrice.toFixed(0)}–₹${maxPrice.toFixed(0)}`}
                                            </td>
                                            <td className="py-2.5 px-3.5 text-right">
                                                <span
                                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                                        outOfStock
                                                            ? 'bg-[#F4EFE6] text-stone-400'
                                                            : isSelected
                                                            ? 'bg-[#14532D] text-white'
                                                            : qtyInBill > 0
                                                            ? 'bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC]'
                                                            : 'bg-[#FAF7F2] text-stone-700 border border-[#E6DFD3]'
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

            {/* Multi-Variant & Quantity Modal */}
            {selectedProduct && (
                <div
                    className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setSelectedProduct(null)}
                >
                    <div
                        className="w-full max-w-lg bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 border-b border-[#EFE9DE] flex items-start justify-between gap-3 bg-[#FAF7F2]">
                            <div>
                                <h3 className="font-display text-base font-semibold text-stone-900">
                                    {selectedProduct.name}
                                </h3>
                                <p className="text-[11px] text-stone-500 mt-0.5">
                                    {selectedProduct.brand ? `${selectedProduct.brand} • ` : ''}
                                    {selectedProduct.category_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedProduct(null)}
                                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-[#F4EFE6] transition"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-4 max-h-80 overflow-y-auto divide-y divide-[#EFE9DE]">
                            {(selectedProduct.variants || []).map((v, idx) => {
                                const out = Number(v.stock) <= 0;
                                const vPrice = Number(v.bulk_price ?? v.retail_price ?? 0);
                                const qty = Number(variantQtys[v.id] || 0);
                                const firstInStockIdx = (selectedProduct.variants || []).findIndex(
                                    (item) => Number(item.stock) > 0
                                );

                                return (
                                    <div
                                        key={v.id}
                                        className={`py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 ${
                                            out ? 'opacity-50' : ''
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-stone-900">
                                                {v.unit_size || v.variant_name}
                                            </p>
                                            <p className="text-[11px] text-stone-500">
                                                <span className="font-bold text-[#14532D]">
                                                    ₹{vPrice.toFixed(2)}
                                                </span>
                                                {out
                                                    ? ' • Out of stock'
                                                    : showStock
                                                    ? ` • ${v.stock} in stock`
                                                    : ''}
                                            </p>
                                        </div>

                                        <div className="inline-flex items-center border border-[#E6DFD3] rounded-xl bg-white overflow-hidden shrink-0">
                                            <button
                                                type="button"
                                                disabled={out || qty <= 0}
                                                onClick={() => setVariantQty(v, qty - 1)}
                                                className="px-2.5 py-1.5 text-stone-600 hover:bg-[#FAF7F2] disabled:opacity-40"
                                            >
                                                <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <input
                                                ref={idx === firstInStockIdx ? firstQtyRef : undefined}
                                                type="number"
                                                min="0"
                                                max={v.stock}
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
                                                disabled={out || qty >= Number(v.stock)}
                                                onClick={() => setVariantQty(v, qty + 1)}
                                                className="px-2.5 py-1.5 text-stone-600 hover:bg-[#FAF7F2] disabled:opacity-40"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                            </button>
                                        </div>

                                        <div className="w-20 text-right shrink-0">
                                            <p className="text-xs font-bold text-stone-900 tabular-nums">
                                                ₹{(vPrice * qty).toFixed(2)}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="px-5 py-3.5 bg-[#FAF7F2] border-t border-[#EFE9DE] flex items-center justify-between gap-3">
                            <div>
                                <p className="text-[10px] uppercase font-semibold text-stone-500">
                                    Selected Total ({selectedEntries.length} variants)
                                </p>
                                <p className="text-base font-extrabold tabular-nums text-[#14532D]">
                                    ₹{modalTotal.toFixed(2)}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedProduct(null)}
                                    className="px-4 py-2 rounded-xl border border-[#E6DFD3] bg-white hover:bg-[#F4EFE6] text-stone-700 text-xs font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={selectedEntries.length === 0}
                                    onClick={confirmAdd}
                                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#14532D] hover:bg-[#0D351D] disabled:bg-[#EBE3D5] disabled:text-stone-400 text-white text-xs font-bold shadow-xs transition cursor-pointer"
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

