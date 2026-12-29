import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import DirectQtyInput from '../../Components/DirectQtyInput';
import { useCart } from '../../Context/CartContext';
import { useWishlist } from '../../Context/WishlistContext';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronRight, Heart, Loader2, Share2 } from 'lucide-react';
import { optimizeImageUrl } from '../../utils/media';

export default function ProductShow({
    product,
    relatedProducts = [],
    initialVariantId = null,
    categoryLandingUrl = null,
    seoMeta = {},
}) {
    const { auth } = usePage().props;
    const { items = [], addToCart, isAddingVariant, updateQuantity, openCart } = useCart();
    const { isWishlisted: checkWishlisted, toggleWishlist } = useWishlist();
    const variants = product.variants || [];
    const defaultVariant = variants.find((v) => Number(v.id) === Number(initialVariantId)) || variants[0] || {};

    const [selectedVariantId, setSelectedVariantId] = useState(defaultVariant.id);
    const selectedVariant = variants.find((v) => Number(v.id) === Number(selectedVariantId)) || defaultVariant;
    const isWishlisted = checkWishlisted(product.id, selectedVariantId);

    useEffect(() => {
        const nextVariant = variants.find((v) => Number(v.id) === Number(initialVariantId)) || variants[0] || {};
        setSelectedVariantId(nextVariant.id);
        setActiveImageIndex(0);
    }, [product.id, initialVariantId]);

    const variantImagesList = (selectedVariant?.images && selectedVariant.images.length > 0)
        ? selectedVariant.images
        : (selectedVariant?.image_url ? [{ id: 'default', url: selectedVariant.image_url }] : []);

    const [activeImageIndex, setActiveImageIndex] = useState(0);
    const [showAllDetails, setShowAllDetails] = useState(false);
    const [copiedShare, setCopiedShare] = useState(false);

    const handleShare = async () => {
        const shareUrl = window.location.href;
        const shareData = {
            title: product.name,
            text: `Check out ${product.name} on Newbie Service`,
            url: shareUrl,
        };

        if (navigator.share) {
            try {
                await navigator.share(shareData);
                return;
            } catch (err) {
                if (err?.name === 'AbortError') return;
            }
        }

        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedShare(true);
            setTimeout(() => setCopiedShare(false), 2000);
        } catch {
            // Ignore clipboard errors in restricted contexts
        }
    };

    const handleSelectVariant = (id) => {
        setSelectedVariantId(id);
        setActiveImageIndex(0);
    };

    const activeImageObj = variantImagesList[activeImageIndex];
    const currentImage = activeImageObj?.url || selectedVariant?.image_url;

    const isRetailer = Boolean(auth?.user?.is_retailer);
    const retailerPrice = selectedVariant.bulk_price ? Number(selectedVariant.bulk_price) : null;
    const price = isRetailer && retailerPrice !== null ? retailerPrice : Number(selectedVariant.retail_price || 0);

    const mrp = selectedVariant.mrp ? Number(selectedVariant.mrp) : null;
    const hasDiscount = Boolean(mrp && mrp > price);
    const discountPercent = hasDiscount ? Math.round(((mrp - price) / mrp) * 100) : 0;

    const formatPrice = (value) => {
        const num = Number(value || 0);
        return Number.isInteger(num)
            ? num.toLocaleString('en-IN')
            : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const getCategoryEmoji = (cat) => {
        const c = (cat?.name || cat?.value || cat || '').toUpperCase();
        if (c.includes('MILK') || c.includes('DAIRY')) return '🥛';
        if (c.includes('WATER')) return '💧';
        if (c.includes('BEVERAGE') || c.includes('JUICE') || c.includes('DRINK')) return '🍹';
        if (c.includes('BAKER') || c.includes('BREAD')) return '🥖';
        if (c.includes('FRUIT') || c.includes('APPLE')) return '🍎';
        if (c.includes('VEG')) return '🥦';
        if (c.includes('SNACK')) return '🍪';
        return '📦';
    };

    return (
        <ShopLayout>
            <Head title={seoMeta?.title || `${product.name} in Purnea | Newbie Service`}>
                <meta
                    head-key="description"
                    name="description"
                    content={seoMeta?.description || product.description || `Buy ${product.name} online in Purnea, Bihar at Newbie Service.`}
                />
                {Array.isArray(seoMeta?.keywords) && seoMeta.keywords.length > 0 && (
                    <meta
                        head-key="keywords"
                        name="keywords"
                        content={seoMeta.keywords.join(', ')}
                    />
                )}
            </Head>

            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5 sm:space-y-6">
                {/* Back + Breadcrumb Bar */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                        <Link
                            href={product.category?.slug ? `/?category=${product.category.slug}` : '/'}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0 transition"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                        </Link>
                        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                            <Link href="/" className="hover:text-brand-700 transition">
                                Home
                            </Link>
                            {product.category?.name && (
                                <>
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <Link
                                        href={product.category.slug ? `/?category=${product.category.slug}` : '/'}
                                        className="hover:text-brand-700 transition truncate"
                                    >
                                        {product.category.name}
                                    </Link>
                                </>
                            )}
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="font-semibold text-slate-800 truncate">{product.name}</span>
                        </nav>
                    </div>
                </div>

                <div className="lg:grid lg:grid-cols-12 lg:gap-x-8 items-start">
                    {/* Image Gallery */}
                    <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-3">
                        {/* Thumbnails — only when selected variant has multiple images */}
                        {variantImagesList.length > 1 && (
                            <div className="flex sm:flex-col gap-2 sm:w-16 overflow-x-auto scrollbar-none">
                                {variantImagesList.map((img, idx) => (
                                    <button
                                        key={img.id || idx}
                                        type="button"
                                        onClick={() => setActiveImageIndex(idx)}
                                        className={`w-14 sm:w-full aspect-square rounded-lg border p-1 overflow-hidden flex items-center justify-center transition shrink-0 cursor-pointer ${
                                            activeImageIndex === idx
                                                ? 'border-brand-700 bg-brand-50'
                                                : 'border-slate-200 bg-white hover:border-slate-300'
                                        }`}
                                    >
                                        <img src={optimizeImageUrl(img.thumbnail_url || img.url, 120)} width="64" height="64" loading="lazy" className="w-full h-full object-contain" alt={`${product.name} thumbnail ${idx + 1}`} />
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Main Image */}
                        <div className="flex-1 aspect-[4/3] sm:aspect-square rounded-xl bg-white border border-slate-200 flex items-center justify-center relative overflow-hidden">
                            {currentImage ? (
                                <img
                                    key={currentImage}
                                    src={optimizeImageUrl(currentImage, 600)}
                                    alt={product.name}
                                    width="500"
                                    height="500"
                                    fetchPriority="high"
                                    className="w-full h-full object-contain p-5 sm:p-6"
                                    onError={(e) => {
                                        if (activeImageObj?.thumbnail_url && e.currentTarget.src !== activeImageObj.thumbnail_url) {
                                            e.currentTarget.src = activeImageObj.thumbnail_url;
                                        }
                                    }}
                                />
                            ) : (
                                <span className="text-7xl filter opacity-80">
                                    {getCategoryEmoji(product.category)}
                                </span>
                            )}

                            <div className="absolute top-3 left-3">
                                <span className="text-brand-800 bg-brand-50 border border-brand-200 text-[10px] font-bold px-2 py-0.5 rounded">
                                    In Stock
                                </span>
                            </div>

                            <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleShare}
                                    className={`w-8 h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                                        copiedShare
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                            : 'bg-white border-slate-200 text-slate-500 hover:text-brand-700 hover:border-slate-300'
                                    }`}
                                    title={copiedShare ? 'Link copied!' : 'Share product'}
                                    aria-label={copiedShare ? 'Link copied' : 'Share product'}
                                >
                                    {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                                </button>

                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        toggleWishlist(product.id, selectedVariantId);
                                    }}
                                    className={`w-8 h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
                                        isWishlisted
                                            ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                                            : 'bg-white border-slate-200 text-slate-500 hover:text-rose-600 hover:border-slate-300'
                                    }`}
                                    title={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                                >
                                    <Heart className={`w-4 h-4 transition-colors ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Product Details */}
                    <div className="lg:col-span-6 mt-4 lg:mt-0 bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                            {product.brand && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 border border-slate-200 text-slate-700">
                                    {product.brand}
                                </span>
                            )}
                            {product.category?.name && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-50 border border-brand-200 text-brand-800">
                                    {product.category.name}
                                </span>
                            )}
                            {isRetailer && Number(selectedVariant?.min_bulk_qty) > 1 && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 border border-amber-200 text-amber-800">
                                    MOQ {selectedVariant.min_bulk_qty}
                                </span>
                            )}
                        </div>

                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-snug">
                            {product.name}
                        </h1>

                        <div className="mt-3 flex items-baseline gap-2.5 flex-wrap">
                            <p className="text-2xl font-bold text-slate-900 tabular-nums">
                                ₹{formatPrice(price)}
                            </p>
                            {hasDiscount && (
                                <>
                                    <p className="text-sm text-slate-400 line-through tabular-nums">
                                        MRP ₹{formatPrice(mrp)}
                                    </p>
                                    <span className="text-brand-800 font-bold text-[11px] bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
                                        {discountPercent}% OFF
                                    </span>
                                </>
                            )}
                            {isRetailer && (
                                <span className="text-emerald-700 font-semibold text-[11px] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                    Trade Rate
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                            Inclusive of taxes &bull; Wholesale supply
                        </p>

                        {product.description && (
                            <div className="mt-4 pt-4 border-t border-slate-100 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                                <p>{product.description}</p>
                            </div>
                        )}

                        {/* Available Pack Sizes */}
                        <div className="mt-5 pt-4 border-t border-slate-100">
                            <h2 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                                Select Pack Size
                            </h2>

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {variants.map((variant) => {
                                    const vPrice = isRetailer && variant.bulk_price !== null
                                        ? Number(variant.bulk_price)
                                        : Number(variant.retail_price || 0);
                                    const active = Number(selectedVariantId) === Number(variant.id);
                                    return (
                                        <button
                                            key={variant.id}
                                            type="button"
                                            onClick={() => handleSelectVariant(variant.id)}
                                            className={`border rounded-lg py-2 px-3 flex flex-col items-start transition cursor-pointer ${
                                                active
                                                    ? 'border-brand-700 bg-brand-50 text-brand-800'
                                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                            }`}
                                        >
                                            <span className="text-xs font-bold uppercase leading-tight">{variant.unit_size}</span>
                                            <span className={`text-[11px] tabular-nums mt-0.5 ${active ? 'text-brand-700 font-semibold' : 'text-slate-500'}`}>
                                                ₹{formatPrice(vPrice)}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {(() => {
                                const minQty = isRetailer ? Math.max(1, parseInt(selectedVariant?.min_bulk_qty, 10) || 1) : 1;
                                const cartItem = items.find((item) => Number(item.id) === Number(selectedVariantId));

                                if (cartItem) {
                                    return (
                                        <div className="mt-5 flex items-center gap-2.5">
                                            <div className="h-11 flex items-center bg-brand-700 text-white rounded-lg overflow-hidden select-none">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(selectedVariantId, -1)}
                                                    className="h-full px-4 text-sm font-bold hover:bg-brand-800 active:bg-brand-800 transition cursor-pointer"
                                                    aria-label="Decrease quantity"
                                                >
                                                    −
                                                </button>
                                                <DirectQtyInput
                                                    quantity={cartItem.quantity}
                                                    min={minQty}
                                                    max={selectedVariant?.stock}
                                                    onCommit={(delta) => updateQuantity(selectedVariantId, delta)}
                                                    className="w-12 h-full bg-brand-800/40 text-white text-center text-sm font-bold border-x border-brand-500/40 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(selectedVariantId, 1)}
                                                    className="h-full px-4 text-sm font-bold hover:bg-brand-800 active:bg-brand-800 transition cursor-pointer"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={openCart}
                                                className="flex-1 h-11 bg-brand-50 hover:bg-brand-100 border border-brand-200 text-brand-800 rounded-lg font-semibold text-sm transition cursor-pointer"
                                            >
                                                View Cart
                                            </button>
                                        </div>
                                    );
                                }

                                const adding = isAddingVariant(selectedVariantId);

                                return (
                                    <button
                                        type="button"
                                        disabled={adding}
                                        onClick={() => addToCart(selectedVariantId, minQty)}
                                        className="w-full mt-5 h-11 rounded-lg font-semibold text-sm transition bg-brand-700 hover:bg-brand-800 active:bg-brand-800 disabled:opacity-75 disabled:cursor-wait text-white cursor-pointer inline-flex items-center justify-center gap-2 select-none"
                                    >
                                        {adding && <Loader2 className="w-4 h-4 animate-spin" />}
                                        <span>
                                            {adding
                                                ? 'Adding to Order...'
                                                : `Add to Order${isRetailer && minQty > 1 ? ` (MOQ ${minQty})` : ''}`}
                                        </span>
                                    </button>
                                );
                            })()}

                            {isRetailer && !auth?.user?.is_kyc_approved && (
                                <p className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-lg mt-3 text-center font-medium border border-amber-200">
                                    Retailer Account: KYC approval is required before placing orders.
                                </p>
                            )}

                            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-700" />
                                    Authorised Wholesale Stock
                                </span>
                                <span className="font-medium text-slate-600">
                                    {selectedVariant?.unit_size}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Product Details & Specifications */}
                {Array.isArray(product.details) && product.details.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                        <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">Specifications</h2>
                            {product.details.length > 6 && (
                                <button
                                    type="button"
                                    onClick={() => setShowAllDetails((prev) => !prev)}
                                    className="text-xs font-semibold text-brand-700 hover:text-brand-800 cursor-pointer"
                                >
                                    {showAllDetails ? 'Show less' : 'View all'}
                                </button>
                            )}
                        </div>

                        <div className="divide-y divide-slate-100">
                            {(showAllDetails ? product.details : product.details.slice(0, 6)).map((item, idx) => (
                                <div key={idx} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-0.5 sm:gap-4 text-xs">
                                    <dt className="font-semibold text-slate-500">{item.key}</dt>
                                    <dd className="sm:col-span-2 text-slate-800 whitespace-pre-line leading-relaxed">
                                        {item.value}
                                    </dd>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Related Products */}
                {relatedProducts.length > 0 && (
                    <div className="pt-2 space-y-3.5">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Related Products
                            </h2>
                            {product.category?.slug && (
                                <Link
                                    href={`/?category=${product.category.slug}`}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 transition"
                                >
                                    <span>View all</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
                            {relatedProducts.flatMap((related) =>
                                (related.variants || []).map((variant) => (
                                    <ProductCard
                                        key={`${related.id}-${variant.id}`}
                                        product={related}
                                        variant={variant}
                                        categoryName={related.category?.name || product.category?.name}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                )}
            </div>
        </ShopLayout>
    );
}
