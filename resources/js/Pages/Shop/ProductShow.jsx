import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import DirectQtyInput from '../../Components/DirectQtyInput';
import { useCart } from '../../Context/CartContext';
import { useWishlist } from '../../Context/WishlistContext';
import { ArrowRight, Check, CheckCircle2, Clock, Heart, Loader2, Share2 } from 'lucide-react';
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

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="lg:grid lg:grid-cols-2 lg:gap-x-12 items-start">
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
                                                ? 'border-purple-500 bg-purple-50 ring-1 ring-purple-500'
                                                : 'border-slate-100 bg-white hover:border-slate-200'
                                        }`}
                                    >
                                        <img src={optimizeImageUrl(img.thumbnail_url || img.url, 120)} width="64" height="64" loading="lazy" className="w-full h-full object-contain rounded-lg" alt={`${product.name} thumbnail ${idx + 1}`} />
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Main Image */}
                        <div className="flex-1 aspect-square rounded-2xl bg-white border border-slate-100 flex items-center justify-center relative overflow-hidden shadow-xs">
                            {currentImage ? (
                                <img
                                    key={currentImage}
                                    src={optimizeImageUrl(currentImage, 600)}
                                    alt={product.name}
                                    width="500"
                                    height="500"
                                    fetchPriority="high"
                                    className="w-full h-full object-contain p-4"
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

                            <div className="absolute top-3.5 left-3.5">
                                <span className="text-white text-[10px] font-bold px-2.5 py-1 rounded-md shadow-xs bg-blue-600">
                                    In Stock
                                </span>
                            </div>

                            <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleShare}
                                    className={`w-9 h-9 rounded-full border flex items-center justify-center transition shadow-xs cursor-pointer ${
                                        copiedShare
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                                            : 'bg-white/95 border-slate-100 text-slate-400 hover:text-purple-600 hover:border-slate-200'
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
                                            : 'bg-white/95 border-slate-100 text-slate-400 hover:text-rose-500 hover:border-slate-200'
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
                    <div className="mt-8 lg:mt-0 bg-white border border-slate-100 rounded-2xl p-6 shadow-xs">
                        <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 mb-2">
                            {product.brand}
                        </span>

                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                            {product.name}
                        </h1>

                        <div className="mt-3 flex items-baseline gap-3">
                            <p className="text-2xl font-black text-slate-900">
                                ₹{formatPrice(price)}
                            </p>
                            {isRetailer && (
                                <span className="text-purple-700 font-bold text-xs bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                                    Retailer Price
                                </span>
                            )}
                            {hasDiscount && (
                                <>
                                    <p className="text-sm text-slate-400 line-through">
                                        ₹{formatPrice(mrp)}
                                    </p>
                                    <span className="text-emerald-700 font-bold text-xs bg-emerald-50 px-2 py-0.5 rounded-md">
                                        {discountPercent}% OFF
                                    </span>
                                </>
                            )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Inclusive of all taxes &bull; Delivery available in Purnea, Bihar
                        </p>

                        {product.description && (
                            <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
                                <p>{product.description}</p>
                            </div>
                        )}

                        {/* Available Sizes */}
                        <div className="mt-6 pt-4 border-t border-slate-100">
                            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                                Available Sizes
                            </h2>

                            <div className="grid grid-cols-3 gap-2">
                                {variants.map((variant) => (
                                    <button
                                        key={variant.id}
                                        type="button"
                                        onClick={() => handleSelectVariant(variant.id)}
                                        className={`border rounded-xl py-2 px-3 flex items-center justify-center text-xs font-semibold uppercase transition ${
                                            selectedVariantId === variant.id
                                                ? 'border-purple-500 bg-purple-50 text-purple-700'
                                                : 'border-slate-200/80 text-slate-700 hover:bg-slate-50'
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
                                            <div className="flex items-center bg-purple-600 text-white rounded-xl shadow-xs">
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(selectedVariantId, -1)}
                                                    className="px-4 py-3 text-sm font-bold hover:bg-purple-700 rounded-l-xl transition cursor-pointer"
                                                    aria-label="Decrease quantity"
                                                >
                                                    -
                                                </button>
                                                <DirectQtyInput
                                                    quantity={cartItem.quantity}
                                                    min={minQty}
                                                    max={selectedVariant?.stock}
                                                    onCommit={(delta) => updateQuantity(selectedVariantId, delta)}
                                                    className="w-14 bg-purple-700/60 text-white text-center text-sm font-bold py-3 border-x border-purple-500/40 focus:outline-none focus:bg-purple-800/70 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => updateQuantity(selectedVariantId, 1)}
                                                    className="px-4 py-3 text-sm font-bold hover:bg-purple-700 rounded-r-xl transition cursor-pointer"
                                                    aria-label="Increase quantity"
                                                >
                                                    +
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={openCart}
                                                className="flex-1 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 py-3 rounded-xl font-bold text-sm transition cursor-pointer"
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
                                        className="w-full mt-6 py-3 rounded-xl font-bold text-sm transition shadow-xs bg-purple-600 hover:bg-purple-700 disabled:opacity-75 disabled:cursor-wait text-white cursor-pointer inline-flex items-center justify-center gap-2"
                                    >
                                        {adding && <Loader2 className="w-4 h-4 animate-spin" />}
                                        <span>
                                            {adding
                                                ? 'Adding to Cart...'
                                                : `Add to Cart${isRetailer && minQty > 1 ? ` (${minQty} units)` : ''}`}
                                        </span>
                                    </button>
                                );
                            })()}

                            {isRetailer && !auth?.user?.is_kyc_approved && (
                                <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-lg mt-3 text-center font-medium border border-amber-200">
                                    ℹ️ Retailer Account: You can view products and add items to cart. KYC approval is required to place orders.
                                </p>
                            )}

                            <div className="mt-6 flex items-center justify-center gap-6 text-xs text-slate-500">
                                <div className="flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                    <span>Authentic Products</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Product Details & Specifications */}
                {Array.isArray(product.details) && product.details.length > 0 && (
                    <div className="mt-8 bg-white border border-slate-100 rounded-2xl p-6 shadow-xs">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                            <h2 className="text-base font-bold text-slate-900">Product Details</h2>
                            {product.details.length > 6 && (
                                <button
                                    type="button"
                                    onClick={() => setShowAllDetails((prev) => !prev)}
                                    className="text-xs font-bold text-purple-600 hover:text-purple-700 cursor-pointer"
                                >
                                    {showAllDetails ? 'Show less' : 'View details'}
                                </button>
                            )}
                        </div>

                        <div className="divide-y divide-slate-100">
                            {(showAllDetails ? product.details : product.details.slice(0, 6)).map((item, idx) => (
                                <div key={idx} className="py-3 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 text-xs">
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
                    <div className="mt-10 sm:mt-12 space-y-4">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                                Related Products
                            </h2>
                            {product.category?.slug && (
                                <Link
                                    href={`/?category=${product.category.slug}`}
                                    className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 hover:text-purple-700 transition"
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
