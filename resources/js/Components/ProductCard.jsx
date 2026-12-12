import React, { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';
import { useWishlist } from '../Context/WishlistContext';
import DirectQtyInput from './DirectQtyInput';
import { optimizeImageUrl } from '../utils/media';
import { Heart, Minus, Plus } from 'lucide-react';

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

    const { items = [], addToCart, updateQuantity } = useCart();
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
    const isOutOfStock = Number(selectedVariant?.stock ?? 0) <= 0;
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

    return (
        <div
            className={`bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col h-full hover:shadow-md hover:shadow-slate-900/5 hover:border-slate-300 transition-all duration-200 relative group ${className}`}
        >
            {/* Discount Ribbon */}
            {hasDiscount && discountPercent > 0 && (
                <span className="absolute top-2.5 left-2.5 z-10 bg-amber-400 text-slate-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full tracking-tight shadow-2xs">
                    {discountPercent}% OFF
                </span>
            )}

            {/* Wishlist Button */}
            <button
                type="button"
                onClick={toggleWishlist}
                className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer border ${
                    isWishlisted
                        ? 'bg-rose-50 border-rose-200 text-rose-500'
                        : 'bg-white/90 border-slate-200 text-slate-400 hover:text-rose-500 hover:border-rose-200'
                }`}
                title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            >
                <Heart className={`w-3.5 h-3.5 transition-colors ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            {/* Clean Image Stage */}
            <Link
                href={productHref}
                className="relative h-40 w-full bg-slate-50 flex items-center justify-center overflow-hidden p-4 border-b border-slate-100"
            >
                {image ? (
                    <img
                        src={image}
                        alt={product.name}
                        width="140"
                        height="140"
                        loading="lazy"
                        decoding="async"
                        className={`max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105 ${
                            isOutOfStock ? 'opacity-45 grayscale-[30%]' : ''
                        }`}
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <span className="text-4xl filter grayscale opacity-50 transition duration-300 group-hover:scale-110">
                        {getCategoryEmoji(product.category)}
                    </span>
                )}
            </Link>

            {/* Product Details */}
            <div className="p-3.5 flex flex-col flex-1">
                {product.brand && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate mb-0.5">
                        {product.brand}
                    </span>
                )}

                <Link
                    href={productHref}
                    className="block group-hover:text-emerald-700 transition-colors"
                >
                    <h2 className="font-ui text-[13px] font-bold text-slate-900 leading-snug line-clamp-2 min-h-[2.25rem]">
                        {product.name}
                    </h2>
                </Link>

                {/* Pack Size / Variant Selector */}
                <div className="mt-2 min-h-[1.5rem] flex items-center">
                    {!isStandaloneVariant && variants.length > 1 ? (
                        <div className="flex gap-1 overflow-x-auto scrollbar-none py-0.5 w-full">
                            {variants.map((v) => (
                                <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => handleSelectVariant(v)}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap transition cursor-pointer border shrink-0 ${
                                        activeVariantId === v.id
                                            ? 'bg-slate-900 border-slate-900 text-white'
                                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                                    }`}
                                >
                                    {v.unit_size}
                                </button>
                            ))}
                        </div>
                    ) : selectedVariant.unit_size ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-semibold text-slate-600 truncate">
                            {selectedVariant.unit_size}
                        </span>
                    ) : null}
                </div>

                {/* Price & Action */}
                <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span className="text-sm font-extrabold text-slate-900 block leading-tight tabular-nums">
                            ₹{price}
                        </span>
                        {hasDiscount && (
                            <span className="text-[11px] text-slate-400 line-through block leading-tight tabular-nums">
                                ₹{mrp}
                            </span>
                        )}
                    </div>

                    {cartItem ? (
                        <div className="h-9 bg-slate-900 text-white rounded-xl flex items-center shadow-xs shrink-0 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => updateQuantity(activeVariantId, -1)}
                                className="h-full px-2.5 hover:bg-slate-800 transition cursor-pointer flex items-center justify-center"
                                aria-label="Decrease quantity"
                            >
                                <Minus className="w-3 h-3 stroke-[2.5]" />
                            </button>
                            <DirectQtyInput
                                quantity={cartItem.quantity}
                                min={isRetailer && selectedVariant?.min_bulk_qty > 1 ? selectedVariant.min_bulk_qty : 1}
                                max={selectedVariant?.stock}
                                onCommit={(delta) => updateQuantity(activeVariantId, delta)}
                                className="w-8 h-full bg-slate-800 text-white text-center text-xs font-bold border-x border-slate-700 focus:outline-none focus:bg-slate-700 tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                                type="button"
                                onClick={() => updateQuantity(activeVariantId, 1)}
                                className="h-full px-2.5 hover:bg-slate-800 transition cursor-pointer flex items-center justify-center"
                                aria-label="Increase quantity"
                            >
                                <Plus className="w-3 h-3 stroke-[2.5]" />
                            </button>
                        </div>
                    ) : isOutOfStock ? (
                        <span className="h-9 px-2.5 inline-flex items-center bg-slate-100 text-slate-400 font-semibold text-[10px] rounded-xl uppercase tracking-wide cursor-not-allowed shrink-0">
                            Out of Stock
                        </span>
                    ) : (
                        <button
                            type="button"
                            onClick={() => {
                                const minQty = isRetailer ? Math.max(1, parseInt(selectedVariant.min_bulk_qty, 10) || 1) : 1;
                                addToCart(activeVariantId, minQty);
                            }}
                            className="h-9 px-4 inline-flex items-center justify-center bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all uppercase tracking-wide active:scale-95 cursor-pointer shrink-0"
                        >
                            Add
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
