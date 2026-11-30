import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import CategoryIcon from '../../Components/CategoryIcon';
import { resolveImageUrl } from '../../utils/media';
import { CheckCircle2, MapPin, Phone, Store, User, X } from 'lucide-react';

export default function Home({ groupedProducts = {}, categories = [], banners = [], registeredShops = [] }) {
    const [selectedShop, setSelectedShop] = useState(null);
    const getCategorySlug = (cat, productsList = []) => {
        const firstSlug = productsList[0]?.category?.slug;
        if (firstSlug) return firstSlug;
        const found = categories.find(
            (c) => c.name?.toLowerCase() === cat?.toLowerCase() || c.slug?.toLowerCase() === cat?.toLowerCase()
        );
        return found?.slug || encodeURIComponent(cat.toLowerCase());
    };

    const getCategoryDisplayTitle = (cat) => {
        const found = categories.find(
            (c) => c.name?.toLowerCase() === cat?.toLowerCase() || c.slug?.toLowerCase() === cat?.toLowerCase()
        );
        if (found) return found.name;
        const c = (cat || '').toUpperCase();
        if (c === 'MILK') return 'Milk & Dairy';
        if (c === 'WATER') return 'Water & Hydration';
        if (c === 'BEVERAGES') return 'Beverages & Soft Drinks';
        return cat;
    };

    return (
        <ShopLayout>
            <Head title="Premium Grocery Delivery" />

            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 pb-2 sm:py-6 space-y-6 sm:space-y-8">
                {/* Categories Row */}
                <div>
                    <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400 mb-2.5 sm:mb-3">
                        Shop by Category
                    </h2>
                    <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-8 gap-3 sm:gap-4">
                        {categories.length > 0 ? (
                            categories.map((cat) => {
                                const slug = cat.slug || cat.name?.toLowerCase();
                                return (
                                    <Link
                                        key={cat.id || slug}
                                        href={`/catalog?category=${slug}`}
                                        className="flex flex-col items-center group"
                                    >
                                        <div className="w-full aspect-square rounded-2xl bg-[#eef3fb] group-hover:bg-purple-50 flex items-center justify-center p-2.5 overflow-hidden transition-colors">
                                            <CategoryIcon
                                                icon={cat.icon}
                                                name={cat.name}
                                                className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                                                textClassName="text-3xl sm:text-4xl"
                                            />
                                        </div>
                                        <span className="mt-2 text-[11px] sm:text-xs font-semibold text-slate-800 group-hover:text-purple-700 text-center leading-snug line-clamp-2">
                                            {cat.name}
                                        </span>
                                    </Link>
                                );
                            })
                        ) : (
                            <>
                                <Link
                                    href="/catalog?category=milk"
                                    className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-slate-100 hover:border-purple-200 hover:bg-purple-50/30 transition shadow-xs group"
                                >
                                    <span className="text-3xl mb-1.5">🥛</span>
                                    <span className="text-xs font-semibold text-slate-700 group-hover:text-purple-700">Milk</span>
                                </Link>
                                <Link
                                    href="/catalog?category=water"
                                    className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-slate-100 hover:border-purple-200 hover:bg-purple-50/30 transition shadow-xs group"
                                >
                                    <span className="text-3xl mb-1.5">💧</span>
                                    <span className="text-xs font-semibold text-slate-700 group-hover:text-purple-700">Water</span>
                                </Link>
                                <Link
                                    href="/catalog?category=beverages"
                                    className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white border border-slate-100 hover:border-purple-200 hover:bg-purple-50/30 transition shadow-xs group"
                                >
                                    <span className="text-3xl mb-1.5">🍹</span>
                                    <span className="text-xs font-semibold text-slate-700 group-hover:text-purple-700">Beverages</span>
                                </Link>
                            </>
                        )}
                    </div>
                </div>

                {/* Dynamic Image Banners (managed from Admin Panel) */}
                {(() => {
                    const visibleBanners = banners.filter((b) => resolveImageUrl(b.banner_image));
                    if (visibleBanners.length === 0) return null;

                    const count = visibleBanners.length;
                    const itemWidthClass =
                        count === 1
                            ? 'w-full aspect-[5/2] max-h-56'
                            : count <= 3
                            ? 'shrink-0 w-[85%] sm:w-[58%] md:flex-1 md:min-w-0 aspect-[5/2]'
                            : 'shrink-0 w-[85%] sm:w-[58%] md:w-[32.2%] aspect-[5/2]';

                    return (
                        <div className="flex gap-3 sm:gap-4 overflow-x-auto scrollbar-none snap-x pb-1">
                            {visibleBanners.map((banner) => {
                                const bgImage = resolveImageUrl(banner.banner_image);
                                return (
                                    <Link
                                        key={banner.id}
                                        href={banner.cta_link || '/catalog'}
                                        className={`${itemWidthClass} snap-start overflow-hidden rounded-2xl shadow-xs block bg-slate-100`}
                                    >
                                        <img
                                            src={bgImage}
                                            alt="Banner"
                                            className="w-full h-full object-cover hover:scale-[1.02] transition duration-300"
                                        />
                                    </Link>
                                );
                            })}
                        </div>
                    );
                })()}

                {/* Grouped Product Rows */}
                <div className="space-y-6 sm:space-y-8">
                    {Object.entries(groupedProducts).map(([category, products]) => (
                        <div key={category} id={`category-${category.toLowerCase()}`}>
                            <div className="flex items-center justify-between mb-2.5 sm:mb-3.5">
                                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <span>{getCategoryDisplayTitle(category)}</span>
                                </h2>
                                <Link
                                    href={`/catalog?category=${getCategorySlug(category, products)}`}
                                    className="text-purple-600 hover:text-purple-700 font-bold text-xs uppercase tracking-wider transition"
                                >
                                    See all &rarr;
                                </Link>
                            </div>

                            {/* Horizontal Scroll */}
                            <div className="flex overflow-x-auto pb-1 -mx-3 px-3 sm:-mx-4 sm:px-4 space-x-2.5 sm:space-x-3.5 scrollbar-none">
                                {products.flatMap((product) =>
                                    (product.variants || []).map((variant) => (
                                        <ProductCard
                                            key={`${product.id}-${variant.id}`}
                                            product={product}
                                            variant={variant}
                                            categoryName={category}
                                            className="min-w-[162px] w-[162px] sm:min-w-48 sm:w-[195px] shrink-0"
                                        />
                                    ))
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Registered Partner Shops */}
                {registeredShops.length > 0 && (
                    <div className="pt-2">
                        <div className="flex items-center justify-between mb-2.5 sm:mb-3.5">
                            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <Store className="w-4 h-4 text-purple-600" />
                                <span>Registered Partner Shops</span>
                            </h2>
                            <span className="text-[11px] font-semibold text-slate-400">
                                Click a shop to view details
                            </span>
                        </div>

                        <div className="flex overflow-x-auto pb-2 -mx-3 px-3 sm:-mx-4 sm:px-4 space-x-3 sm:space-x-4 scrollbar-none">
                            {registeredShops.map((shop) => {
                                const imgUrl = resolveImageUrl(shop.shop_image);
                                return (
                                    <button
                                        key={shop.id}
                                        type="button"
                                        onClick={() => setSelectedShop(shop)}
                                        className="min-w-[220px] w-[220px] sm:min-w-[260px] sm:w-[260px] shrink-0 bg-white rounded-2xl border border-slate-100 hover:border-purple-200 shadow-xs overflow-hidden text-left transition group cursor-pointer"
                                    >
                                        <div className="h-36 sm:h-40 w-full bg-slate-100 relative overflow-hidden flex items-center justify-center">
                                            {imgUrl ? (
                                                <img
                                                    src={imgUrl}
                                                    alt={shop.shop_name}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                                />
                                            ) : (
                                                <Store className="w-8 h-8 text-slate-300" />
                                            )}
                                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50/95 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 className="w-2.5 h-2.5" />
                                                <span>Verified</span>
                                            </span>
                                        </div>
                                        <div className="p-3 space-y-0.5">
                                            <p className="text-xs font-bold text-slate-900 truncate group-hover:text-purple-700 transition">
                                                {shop.shop_name}
                                            </p>
                                            {shop.shop_address && (
                                                <p className="text-[11px] text-slate-400 truncate">
                                                    {shop.shop_address}
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Shop Detail Modal */}
            {selectedShop && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
                    onClick={() => setSelectedShop(null)}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-100 shadow-xl w-full max-w-md overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="relative h-48 w-full bg-slate-100 flex items-center justify-center">
                            {resolveImageUrl(selectedShop.shop_image) ? (
                                <img
                                    src={resolveImageUrl(selectedShop.shop_image)}
                                    alt={selectedShop.shop_name}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <Store className="w-12 h-12 text-slate-300" />
                            )}
                            <button
                                type="button"
                                onClick={() => setSelectedShop(null)}
                                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-700 flex items-center justify-center shadow-sm cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">{selectedShop.shop_name}</h3>
                                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Verified Partner Shop</span>
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-2.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                                {selectedShop.owner_name && (
                                    <div className="flex items-center gap-2.5">
                                        <User className="w-4 h-4 text-purple-600 shrink-0" />
                                        <span>
                                            <strong className="text-slate-800">Proprietor:</strong> {selectedShop.owner_name}
                                        </span>
                                    </div>
                                )}
                                {selectedShop.shop_address && (
                                    <div className="flex items-start gap-2.5">
                                        <MapPin className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                                        <span>{selectedShop.shop_address}</span>
                                    </div>
                                )}
                                {selectedShop.phone && (
                                    <div className="flex items-center gap-2.5">
                                        <Phone className="w-4 h-4 text-purple-600 shrink-0" />
                                        <span className="font-mono font-semibold text-slate-800">
                                            {selectedShop.phone}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </ShopLayout>
    );
}
