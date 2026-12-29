import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';
import { useWishlist } from '../Context/WishlistContext';
import DirectQtyInput from './DirectQtyInput';
import { optimizeImageUrl } from '../utils/media';
import { Heart, Loader2, Minus, Plus } from 'lucide-react';

export default function ProductCard({ product, variant = null, className = '', categoryName = '' }) {
    const isStandaloneVariant = Boolean(variant && variant.id);
    const variants = isStandaloneVariant ? [variant] : (product?.variants || []);

    if (!product || !product.id || !variants.length) return null;

    const { auth } = usePage().props;
    const { isWishlisted: checkWishlisted, toggleWishlist: toggleWishlistItem } = useWishlist();
    const isRetailer = Boolean(auth?.user?.is_retailer);
    const getVariantPrice = (v) => (
        isRetailer && v?.bulk_price !== undefined && v?.bulk_price !== null
            ? Number(v.bulk_price)
            : Number(v?.retail_price || 0)
    );

    const { items = [], addToCart, isAddingVariant, updateQuantity } = useCart();
    const firstVariant = variants.find((v) => v.is_default) || variants[0] || {};

    const [selectedVariantId, setSelectedVariantId] = useState(firstVariant.id);
    const [imageError, setImageError] = useState(false);

    const selectedVariant = isStandaloneVariant
        ? variant
        : (variants.find((v) => Number(v.id) === Number(selectedVariantId)) || firstVariant);
    const activeVariantId = selectedVariant.id;
    const price = getVariantPrice(selectedVariant);
    const image = !imageError ? (optimizeImageUrl(selectedVariant.image_url, { width: 320 }) || '') : '';
    const productHref = isStandaloneVariant
        ? route('product.show', { product: product.slug || product.id, variant: activeVariantId })
        : route('product.show', product.slug || product.id);

    const handleSelectVariant = (v) => {
        setSelectedVariantId(v.id);
        setImageError(false);
    };

    const mrp = selectedVariant?.mrp ? Number(selectedVariant.mrp) : null;
    const hasDiscount = Boolean(mrp && mrp > price);
    const discountPercent = hasDiscount ? Math.round(((mrp - price) / mrp) * 100) : 0;
    const isWishlisted = checkWishlisted(product.id, activeVariantId);
    const cartItem = items.find((item) => Number(item.id) === Number(activeVariantId));

    const toggleWishlist = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlistItem(product.id, activeVariantId);
    };

    const getCategoryEmoji = (cat) => {
        const c = (cat?.name || cat?.value || cat || categoryName || '').toUpperCase();
        if (c.includes('MILK') || c.includes('DAIRY')) return '🥛';
        if (c.includes('WATER')) return '💧';
        if (c.includes('BEVERAGE') || c.includes('JUICE') || c.includes('DRINK')) return '🍹';
        return '📦';
    };

    const formatPrice = (value) => {
        const num = Number(value || 0);
        return Number.isInteger(num)
            ? num.toLocaleString('en-IN')
            : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const minBulkQty = Number(selectedVariant?.min_bulk_qty || 1);

    return (
        <div
            className={`bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col h-full hover:border-brand-600/60 transition-colors relative group ${className}`}
        >
            {/* Wishlist Button */}
            <button
                type="button"
                onClick={toggleWishlist}
                className={`absolute top-2 right-2 z-10 w-7 h-7 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                    isWishlisted
                        ? 'bg-rose-50 border-rose-200 text-rose-600'
                        : 'bg-white border-slate-200 text-slate-400 hover:text-rose-600 hover:border-slate-300'
                }`}
                title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            >
                <Heart className={`w-3.5 h-3.5 transition-colors ${isWishlisted ? 'fill-rose-600 text-rose-600' : ''}`} />
            </button>

            {/* Discount Tag (only when there is an actual discount) */}
            {hasDiscount && discountPercent > 0 && (
                <span className="absolute top-2 left-2 z-10 bg-brand-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                    {discountPercent}% OFF
                </span>
            )}

            {/* Clean Image Stage */}
            <Link
                href={productHref}
                className="relative h-36 sm:h-40 w-full bg-slate-50/50 border-b border-slate-100 flex items-center justify-center overflow-hidden p-3"
            >
                {image ? (
                    <img
                        src={image}
                        alt={product.name}
                        width="140"
                        height="140"
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full object-contain"
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <span className="text-4xl filter grayscale opacity-50">
                        {getCategoryEmoji(product.category)}
                    </span>
                )}
            </Link>

            {/* Product Details */}
            <div className="p-3 flex flex-col flex-1">
                {product.brand && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 truncate mb-0.5">
                        {product.brand}
                    </span>
                )}

                <Link
                    href={productHref}
                    className="block group-hover:text-brand-800 transition-colors"
                >
                    <h2 className="text-[13px] font-semibold text-slate-900 leading-snug line-clamp-2 min-h-[2.25rem]">
                        {product.name}
                    </h2>
                </Link>

                {/* Pack Size / Variant Selector */}
                <div className="mt-1.5 min-h-[1.375rem] flex items-center gap-1.5 flex-wrap">
                    {!isStandaloneVariant && variants.length > 1 ? (
                        <div className="flex gap-1 overflow-x-auto scrollbar-none py-0.5 w-full">
                            {variants.map((v) => (
                                <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => handleSelectVariant(v)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap transition cursor-pointer border shrink-0 ${
                                        activeVariantId === v.id
                                            ? 'bg-brand-50 border-brand-600 text-brand-800'
                                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                                    }`}
                                >
                                    {v.unit_size}
                                </button>
                            ))}
                        </div>
                    ) : selectedVariant.unit_size ? (
                        <span className="text-[11px] font-medium text-slate-500 truncate">
                            {selectedVariant.unit_size}
                        </span>
                    ) : null}

                    {isRetailer && minBulkQty > 1 && (
                        <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                            MOQ {minBulkQty}
                        </span>
                    )}
                </div>

                {/* Price & Action */}
                <div className="mt-auto pt-2.5 flex items-center justify-between gap-2 border-t border-slate-100">
                    <div className="min-w-0">
                        <span className="text-sm font-bold text-slate-900 block leading-tight tabular-nums">
                            ₹{formatPrice(price)}
                        </span>
                        {hasDiscount ? (
                            <span className="text-[10px] text-slate-400 line-through block leading-tight tabular-nums">
                                MRP ₹{formatPrice(mrp)}
                            </span>
                        ) : isRetailer ? (
                            <span className="text-[10px] font-medium text-brand-700 block leading-tight">
                                Trade rate
                            </span>
                        ) : null}
                    </div>

                    {cartItem ? (
                        <div className="h-9 sm:h-8 bg-brand-700 text-white rounded-lg flex items-center shrink-0 overflow-hidden select-none">
                            <button
                                type="button"
                                onClick={() => updateQuantity(activeVariantId, -1)}
                                className="h-full px-2.5 sm:px-2 hover:bg-brand-800 active:bg-brand-800 transition cursor-pointer flex items-center justify-center"
                                aria-label="Decrease quantity"
                            >
                                <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                            </button>
                            <DirectQtyInput
                                quantity={cartItem.quantity}
                                min={isRetailer && selectedVariant?.min_bulk_qty > 1 ? selectedVariant.min_bulk_qty : 1}
                                max={selectedVariant?.stock}
                                onCommit={(delta) => updateQuantity(activeVariantId, delta)}
                                className="w-8 sm:w-7 h-full bg-brand-800/40 text-white text-center text-xs font-bold focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                                type="button"
                                onClick={() => updateQuantity(activeVariantId, 1)}
                                className="h-full px-2.5 sm:px-2 hover:bg-brand-800 active:bg-brand-800 transition cursor-pointer flex items-center justify-center"
                                aria-label="Increase quantity"
                            >
                                <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            disabled={isAddingVariant(activeVariantId)}
                            onClick={() => {
                                const minQty = isRetailer ? Math.max(1, parseInt(selectedVariant.min_bulk_qty, 10) || 1) : 1;
                                addToCart(activeVariantId, minQty);
                            }}
                            className="h-9 sm:h-8 px-3.5 sm:px-3 rounded-lg inline-flex items-center justify-center gap-1 bg-brand-700 hover:bg-brand-800 active:bg-brand-800 disabled:opacity-70 disabled:cursor-wait text-white text-xs font-semibold transition cursor-pointer shrink-0 select-none"
                            aria-label={`Add ${product.name} to order`}
                        >
                            {isAddingVariant(activeVariantId) ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <>
                                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                    <span>Add</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
