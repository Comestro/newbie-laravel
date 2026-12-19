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

    return (
        <div
            className={`bg-white rounded-xl border border-slate-200/80 overflow-hidden flex flex-col h-full hover:shadow-md hover:border-slate-300 transition-all duration-200 relative group ${className}`}
        >
            {/* Discount Ribbon */}
            {hasDiscount && discountPercent > 0 && (
                <span className="absolute top-0 left-0 z-10 bg-purple-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-br-lg tracking-tight">
                    {discountPercent}% OFF
                </span>
            )}

            {/* Wishlist Button */}
            <button
                type="button"
                onClick={toggleWishlist}
                className={`absolute top-2 right-2 z-10 w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
                    isWishlisted
                        ? 'bg-rose-50 text-rose-500'
                        : 'bg-white/80 text-slate-400 hover:text-rose-500 hover:bg-slate-50'
                }`}
                title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            >
                <Heart className={`w-4 h-4 transition-colors ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            {/* Clean Image Stage */}
            <Link
                href={productHref}
                className="relative h-40 w-full bg-white flex items-center justify-center overflow-hidden p-4 pb-2"
            >
                {image ? (
                    <img
                        src={image}
                        alt={product.name}
                        width="140"
                        height="140"
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <span className="text-4xl filter grayscale opacity-50 transition duration-300 group-hover:scale-110">
                        {getCategoryEmoji(product.category)}
                    </span>
                )}
            </Link>

            {/* Product Details */}
            <div className="px-3.5 pb-3.5 pt-1 flex flex-col flex-1">
                {product.brand && (
                    <span className="text-[11px] font-medium text-slate-400 truncate mb-0.5">
                        {product.brand}
                    </span>
                )}

                <Link
                    href={productHref}
                    className="block group-hover:text-purple-700 transition-colors"
                >
                    <h2 className="text-[13px] font-semibold text-slate-800 leading-snug line-clamp-2 min-h-[2.25rem]">
                        {product.name}
                    </h2>
                </Link>

                {/* Pack Size / Variant Selector */}
                <div className="mt-1.5 min-h-[1.375rem] flex items-center">
                    {!isStandaloneVariant && variants.length > 1 ? (
                        <div className="flex gap-1 overflow-x-auto scrollbar-none py-0.5 w-full">
                            {variants.map((v) => (
                                <button
                                    key={v.id}
                                    type="button"
                                    onClick={() => handleSelectVariant(v)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap transition cursor-pointer border shrink-0 ${
                                        activeVariantId === v.id
                                            ? 'bg-purple-50 border-purple-400 text-purple-700'
                                            : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                                    }`}
                                >
                                    {v.unit_size}
                                </button>
                            ))}
                        </div>
                    ) : selectedVariant.unit_size ? (
                        <span className="text-xs font-medium text-slate-500 truncate">
                            {selectedVariant.unit_size}
                        </span>
                    ) : null}
                </div>

                {/* Price & Action */}
                <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span className="text-sm font-bold text-slate-900 block leading-tight">
                            ₹{formatPrice(price)}
                        </span>
                        {hasDiscount && (
                            <span className="text-[11px] text-slate-400 line-through block leading-tight">
                                ₹{formatPrice(mrp)}
                            </span>
                        )}
                    </div>

                    {cartItem ? (
                        <div className="h-8 bg-purple-600 text-white rounded-lg flex items-center shadow-xs shrink-0 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => updateQuantity(activeVariantId, -1)}
                                className="h-full px-2 hover:bg-purple-700 transition cursor-pointer flex items-center justify-center"
                                aria-label="Decrease quantity"
                            >
                                <Minus className="w-3 h-3 stroke-[2.5]" />
                            </button>
                            <DirectQtyInput
                                quantity={cartItem.quantity}
                                min={isRetailer && selectedVariant?.min_bulk_qty > 1 ? selectedVariant.min_bulk_qty : 1}
                                max={selectedVariant?.stock}
                                onCommit={(delta) => updateQuantity(activeVariantId, delta)}
                                className="w-8 h-full bg-purple-700/50 text-white text-center text-xs font-bold border-x border-purple-500/40 focus:outline-none focus:bg-purple-800/70 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                                type="button"
                                onClick={() => updateQuantity(activeVariantId, 1)}
                                className="h-full px-2 hover:bg-purple-700 transition cursor-pointer flex items-center justify-center"
                                aria-label="Increase quantity"
                            >
                                <Plus className="w-3 h-3 stroke-[2.5]" />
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
                            className="h-8 px-4 inline-flex items-center justify-center gap-1.5 bg-white border border-purple-600 text-purple-600 hover:bg-purple-600 hover:text-white disabled:opacity-70 disabled:cursor-wait font-bold text-xs rounded-lg transition-all uppercase tracking-wide active:scale-95 cursor-pointer shrink-0"
                        >
                            {isAddingVariant(activeVariantId) ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Adding...</span>
                                </>
                            ) : (
                                'Add'
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
