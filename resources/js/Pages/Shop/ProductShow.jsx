import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import DirectQtyInput from '../../Components/DirectQtyInput';
import { useCart } from '../../Context/CartContext';
import { useWishlist } from '../../Context/WishlistContext';
import { ArrowRight, Check, CheckCircle2, Heart, Share2, ShieldCheck, Truck } from 'lucide-react';
import { optimizeImageUrl } from '../../utils/media';

export default function ProductShow({
    product,
    relatedProducts = [],
    initialVariantId = null,
    categoryLandingUrl = null,
    seoMeta = {},
}) {
    const { auth } = usePage().props;
    const { items = [], addToCart, updateQuantity, openCart } = useCart();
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
    const isOutOfStock = Number(selectedVariant?.stock ?? 0) <= 0;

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

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                <div className="lg:grid lg:grid-cols-2 lg:gap-x-10 items-start">
                    {/* Image Gallery */}
                    <div className="flex flex-col-reverse sm:flex-row gap-3">
                        {/* Thumbnails — only when selected variant has multiple images */}
                        {variantImagesList.length > 1 && (
                            <div className="flex sm:flex-col gap-2.5 sm:w-16 overflow-x-auto">
                                {variantImagesList.map((img, idx) => (
                                    <button
                                        key={img.id || idx}
                                        type="button"
                                        onClick={() => setActiveImageIndex(idx)}
                                        className={`w-14 sm:w-full aspect-square rounded-xl border p-1 overflow-hidden flex items-center justify-center transition shrink-0 cursor-pointer ${
                                            activeImageIndex === idx
                                                ? 'border-[#14532D] bg-[#EDF5F0] ring-1 ring-[#14532D]'
                                                : 'border-[#E6DFD3] bg-[#FFFDF9] hover:border-stone-400'
                                        }`}
                                    >
                                        <img src={optimizeImageUrl(img.thumbnail_url || img.url, 120)} width="64" height="64" loading="lazy" className="w-full h-full object-contain rounded-lg" alt={`${product.name} thumbnail ${idx + 1}`} />
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Main Image */}
                        <div className="flex-1 aspect-square rounded-3xl bg-[#FFFDF9] border border-[#E6DFD3] flex items-center justify-center relative overflow-hidden shadow-xs">
                            {currentImage ? (
                                <img
                                    key={currentImage}
                                    src={optimizeImageUrl(currentImage, 600)}
                                    alt={product.name}
                                    width="500"
                                    height="500"
                                    fetchPriority="high"
                                    className="w-full h-full object-contain p-6"
                                    onError={(e) => {
                                        if (activeImageObj?.thumbnail_url && e.currentTarget.src !== activeImageObj.thumbnail_url) {
                                            e.currentTarget.src = activeImageObj.thumbnail_url;
                                        }
                                    }}
                                />
                            ) : (
                                <span className="text-8xl filter opacity-80">
                                    {getCategoryEmoji(product.category)}
                                </span>
                            )}

                            <div className="absolute top-4 left-4">
                                <span className={`text-[11px] font-bold px-3 py-1 rounded-full shadow-2xs border ${
                                    isOutOfStock
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-[#EDF5F0] text-[#14532D] border-[#D5E8DC]'
                                }`}>
                                    {isOutOfStock ? 'Out of Stock' : 'Fresh & In Stock'}
                                </span>
                            </div>

                            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleShare}
                                    className={`w-9 h-9 rounded-full border flex items-center justify-center transition shadow-xs cursor-pointer ${
                                        copiedShare
                                            ? 'bg-[#EDF5F0] border-[#D5E8DC] text-[#14532D]'
                                            : 'bg-[#FFFDF9]/95 border-[#E6DFD3] text-stone-500 hover:text-[#14532D] hover:border-[#14532D]/40'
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
                                    className={`w-9 h-9 rounded-full border flex items-center justify-center transition shadow-xs cursor-pointer ${
                                        isWishlisted
                                            ? 'bg-rose-50 border-rose-200 text-rose-500 hover:bg-rose-100'
                                            : 'bg-[#FFFDF9]/95 border-[#E6DFD3] text-stone-500 hover:text-rose-500 hover:border-rose-200'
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
                    <div className="mt-8 lg:mt-0 bg-[#FFFDF9] border border-[#E6DFD3] rounded-3xl p-6 sm:p-7 shadow-xs">
                        {product.brand && (
                            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 mb-2.5">
                                {product.brand}
                            </span>
                        )}

                        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900">
                            {product.name}
                        </h1>

                        <div className="mt-3.5 flex flex-wrap items-baseline gap-3">
                            <p className="text-3xl font-extrabold text-stone-900 tabular-nums">
                                ₹{price.toLocaleString()}
                            </p>
                            {isRetailer && (
                                <span className="text-[#14532D] font-bold text-xs bg-[#EDF5F0] px-2.5 py-0.5 rounded-full border border-[#D5E8DC]">
                                    Retailer Price
                                </span>
                            )}
                            {hasDiscount && (
                                <>
                                    <p className="text-sm text-stone-400 line-through tabular-nums">
                                        ₹{mrp.toLocaleString()}
                                    </p>
                                    <span className="text-amber-950 font-extrabold text-xs bg-amber-300 px-2.5 py-0.5 rounded-full">
                                        {discountPercent}% OFF
                                    </span>
                                </>
                            )}
                        </div>
                        <p className="text-xs text-stone-500 mt-1">
                            Inclusive of all taxes &bull; Cold-chain delivery across Purnea, Bihar
                        </p>

                        {product.description && (
                            <div className="mt-4 pt-4 border-t border-[#EFE9DE] text-xs sm:text-[13px] text-stone-600 leading-relaxed">
                                <p>{product.description}</p>
                            </div>
                        )}

                        {/* Available Sizes */}
                        <div className="mt-6 pt-4 border-t border-[#EFE9DE]">
                            <h2 className="font-ui text-xs font-bold text-stone-500 uppercase tracking-wider mb-2.5">
                                Available Pack Sizes
                            </h2>

                            <div className="grid grid-cols-3 gap-2">
                                {variants.map((variant) => (
                                    <button
                                        key={variant.id}
                                        type="button"
                                        onClick={() => handleSelectVariant(variant.id)}
                                        className={`border rounded-xl py-2.5 px-3 flex items-center justify-center text-xs font-bold uppercase transition cursor-pointer ${
                                            selectedVariantId === variant.id
                                                ? 'border-[#14532D] bg-[#EDF5F0] text-[#14532D] ring-1 ring-[#14532D]/20'
                                                : 'border-[#E6DFD3] bg-[#FAF7F2] text-stone-700 hover:bg-[#F4EFE6]'
                                        }`}
                                    >
                                        <span>{variant.unit_size}</span>
                                    </button>
                                ))}
                            </div>

                            {(() => {
                                const minQty = isRetailer ? Math.max(1, parseInt(selectedVariant?.min_bulk_qty, 10) || 1) : 1;
                                const cartItem = items.find((item) => Number(item.id) === Number(selectedVariantId));

                                if (cartItem) {
                                    return (
                                        <div className="mt-6 flex items-center gap-3">
                                            <div className="flex items-center bg-[#14532D] text-white rounded-xl shadow-xs overflow-hidden">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(selectedVariantId, -1)}
                                                    className="px-4 py-3 text-sm font-bold hover:bg-[#0D351D] transition cursor-pointer"
                                                    aria-label="Decrease quantity"
                                                >
                                                    -
                                                </button>
                                                <DirectQtyInput
                                                    quantity={cartItem.quantity}
                                                    min={minQty}
                                                    max={selectedVariant?.stock}
                                                    onCommit={(delta) => updateQuantity(selectedVariantId, delta)}
                                                    className="w-14 bg-[#0D351D]/70 text-white text-center text-sm font-bold py-3 border-x border-emerald-700/50 focus:outline-none focus:bg-[#0D351D] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(selectedVariantId, 1)}
                                                    className="px-4 py-3 text-sm font-bold hover:bg-[#0D351D] transition cursor-pointer"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={openCart}
                                                className="flex-1 bg-[#EDF5F0] hover:bg-[#D5E8DC] border border-[#14532D]/30 text-[#14532D] py-3 rounded-xl font-bold text-sm transition cursor-pointer"
                                            >
                                                View Basket
                                            </button>
                                        </div>
                                    );
                                }

                                return (
                                    <button
                                        type="button"
                                        disabled={isOutOfStock}
                                        onClick={() => addToCart(selectedVariantId, minQty)}
                                        className={`w-full mt-6 py-3.5 rounded-xl font-bold text-sm transition shadow-xs ${
                                            isOutOfStock
                                                ? 'bg-[#F4EFE6] text-stone-400 cursor-not-allowed'
                                                : 'bg-[#14532D] hover:bg-[#0D351D] text-white cursor-pointer'
                                        }`}
                                    >
                                        {isOutOfStock
                                            ? 'Out of Stock'
                                            : `Add to Basket${isRetailer && minQty > 1 ? ` (${minQty} units)` : ''}`}
                                    </button>
                                );
                            })()}

                            {isRetailer && !auth?.user?.is_kyc_approved && (
                                <p className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-xl mt-3 text-center font-medium border border-amber-200">
                                    Retailer Account: You can browse and add items to your basket. KYC approval is required to place orders.
                                </p>
                            )}

                            <div className="mt-6 pt-4 border-t border-[#EFE9DE] grid grid-cols-2 gap-3 text-xs text-stone-600">
                                <div className="flex items-center gap-2 bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#EFE9DE]">
                                    <CheckCircle2 className="w-4 h-4 text-[#14532D] shrink-0" />
                                    <span className="font-medium">Authentic Fresh Batch</span>
                                </div>
                                <div className="flex items-center gap-2 bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#EFE9DE]">
                                    <Truck className="w-4 h-4 text-[#14532D] shrink-0" />
                                    <span className="font-medium">Free Delivery &gt; ₹199</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Product Details & Specifications */}
                {Array.isArray(product.details) && product.details.length > 0 && (
                    <div className="mt-8 bg-[#FFFDF9] border border-[#E6DFD3] rounded-3xl p-6 shadow-xs">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#EFE9DE]">
                            <h2 className="font-display text-lg font-semibold text-stone-900">Product Details</h2>
                            {product.details.length > 6 && (
                                <button
                                    type="button"
                                    onClick={() => setShowAllDetails((prev) => !prev)}
                                    className="text-xs font-bold text-[#14532D] hover:text-[#0D351D] cursor-pointer"
                                >
                                    {showAllDetails ? 'Show less' : 'View details'}
                                </button>
                            )}
                        </div>

                        <div className="divide-y divide-[#EFE9DE]">
                            {(showAllDetails ? product.details : product.details.slice(0, 6)).map((item, idx) => (
                                <div key={idx} className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-xs">
                                    <dt className="font-semibold text-stone-500">{item.key}</dt>
                                    <dd className="sm:col-span-2 text-stone-800 whitespace-pre-line leading-relaxed">
                                        {item.value}
                                    </dd>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Related Products */}
                {relatedProducts.length > 0 && (
                    <div className="mt-10 sm:mt-12 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="font-display text-xl sm:text-2xl font-semibold text-stone-900">
                                Related Products
                            </h2>
                            {product.category?.slug && (
                                <Link
                                    href={`/?category=${product.category.slug}`}
                                    className="inline-flex items-center gap-1 text-xs font-bold text-[#14532D] hover:text-[#0D351D] transition"
                                >
                                    <span>See all</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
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
