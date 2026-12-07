import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, router } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import CategoryIcon from '../../Components/CategoryIcon';
import { optimizeImageUrl, resolveImageUrl } from '../../utils/media';
import { CheckCircle2, MapPin, Phone, Store, User, X } from 'lucide-react';

export default function Home({
    products,
    selectedCategory = null,
    filters = {},
    categories = [],
    banners = [],
    registeredShops = [],
    seoMeta = {},
}) {
    const [selectedShop, setSelectedShop] = useState(null);
    const activeCategory = filters.category || selectedCategory || null;
    const activeSearch = filters.search || '';

    const initialList = products?.data || (Array.isArray(products) ? products : []);
    const [productList, setProductList] = useState(initialList);
    const [nextPageUrl, setNextPageUrl] = useState(products?.next_page_url || null);
    const [isLoadingMore, setIsLoadingMore] = useState(false);

    const loadMoreRef = useRef(null);
    const loadingRef = useRef(false);

    useEffect(() => {
        const list = products?.data || (Array.isArray(products) ? products : []);
        setProductList(list);
        setNextPageUrl(products?.next_page_url || null);
        loadingRef.current = false;
        setIsLoadingMore(false);
    }, [products]);

    const fetchNextPage = useCallback(async () => {
        if (!nextPageUrl || loadingRef.current) return;
        loadingRef.current = true;
        setIsLoadingMore(true);

        try {
            const url = new URL(nextPageUrl, window.location.origin);
            url.searchParams.set('load_more', '1');
            const response = await fetch(url.toString(), {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            if (!response.ok) return;
            const data = await response.json();
            const incoming = Array.isArray(data?.data) ? data.data : [];

            setProductList((prev) => {
                const seen = new Set(prev.map((item) => item.id));
                const uniqueIncoming = incoming.filter((item) => !seen.has(item.id));
                return [...prev, ...uniqueIncoming];
            });
            setNextPageUrl(data?.next_page_url || null);
        } finally {
            loadingRef.current = false;
            setIsLoadingMore(false);
        }
    }, [nextPageUrl]);

    useEffect(() => {
        const target = loadMoreRef.current;
        if (!target || !nextPageUrl) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    fetchNextPage();
                }
            },
            { rootMargin: '250px' }
        );

        observer.observe(target);
        return () => observer.disconnect();
    }, [nextPageUrl, fetchNextPage]);

    const handleSelectCategory = (slug) => {
        const nextCategory = activeCategory?.toLowerCase() === slug?.toLowerCase() ? undefined : (slug || undefined);
        const query = {};
        if (nextCategory) query.category = nextCategory;
        if (activeSearch) query.search = activeSearch;
        router.get('/', query, { preserveState: true, preserveScroll: true, replace: true });
    };

    const getCategoryDisplayTitle = (cat) => {
        if (!cat) return 'All Products';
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

    const normalizeShopLink = (link) => {
        if (!link) return '/';
        return link.replace(/^\/catalog(?=\?|$)/, '/');
    };

    return (
        <ShopLayout>
            <Head title={seoMeta?.title || (activeCategory ? `${activeCategory} - Fresh Dairy & Essentials` : 'Newbie Service - Milk & Dairy Products in Purnea (Purnia), Bihar')}>
                <meta
                    head-key="description"
                    name="description"
                    content={seoMeta?.description || 'Buy fresh milk, dahi, curd, lassi, paneer and dairy products online in Purnea (Purnia), Bihar. Explore Newbie Service for convenient dairy shopping and delivery.'}
                />
            </Head>

            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 pb-2 sm:py-6 space-y-6 sm:space-y-8">
                {/* Categories Row */}
                <div>
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400 mb-2.5 sm:mb-3">
                        Shop by Category
                    </p>
                    <div className="flex items-start gap-2.5 sm:gap-4 overflow-x-auto scrollbar-none pb-1">
                        <button
                            type="button"
                            onClick={() => handleSelectCategory(null)}
                            className="w-16 sm:w-20 lg:w-24 shrink-0 flex flex-col items-center group cursor-pointer"
                        >
                            <div className={`w-full aspect-square rounded-xl sm:rounded-2xl flex items-center justify-center p-1.5 sm:p-2.5 overflow-hidden transition-all border ${
                                !activeCategory
                                    ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-200/70'
                                    : 'bg-[#eef3fb] border-transparent group-hover:bg-purple-50'
                            }`}>
                                <span className="text-2xl sm:text-3xl transition-transform duration-300 group-hover:scale-105">🛒</span>
                            </div>
                            <span className={`mt-1 sm:mt-2 text-[10px] sm:text-xs font-semibold text-center leading-tight sm:leading-snug line-clamp-2 ${
                                !activeCategory ? 'text-purple-700 font-bold' : 'text-slate-800 group-hover:text-purple-700'
                            }`}>
                                All Products
                            </span>
                        </button>

                        {categories.map((cat) => {
                            const slug = cat.slug || cat.name?.toLowerCase();
                            const isSelected =
                                activeCategory?.toLowerCase() === slug?.toLowerCase() ||
                                activeCategory?.toLowerCase() === cat.name?.toLowerCase();
                            return (
                                <button
                                    key={cat.id || slug}
                                    type="button"
                                    onClick={() => handleSelectCategory(slug)}
                                    className="w-16 sm:w-20 lg:w-24 shrink-0 flex flex-col items-center group cursor-pointer"
                                >
                                    <div className={`w-full aspect-square rounded-xl sm:rounded-2xl flex items-center justify-center p-1.5 sm:p-2.5 overflow-hidden transition-all border ${
                                        isSelected
                                            ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-200/70'
                                            : 'bg-[#eef3fb] border-transparent group-hover:bg-purple-50'
                                    }`}>
                                        <CategoryIcon
                                            icon={cat.icon}
                                            name={cat.name}
                                            className="w-full h-full object-contain mix-blend-multiply transition-transform duration-300 group-hover:scale-105"
                                            textClassName="text-2xl sm:text-3xl"
                                        />
                                    </div>
                                    <span className={`mt-1 sm:mt-2 text-[10px] sm:text-xs font-semibold text-center leading-tight sm:leading-snug line-clamp-2 ${
                                        isSelected ? 'text-purple-700 font-bold' : 'text-slate-800 group-hover:text-purple-700'
                                    }`}>
                                        {cat.name}
                                    </span>
                                </button>
                            );
                        })}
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
                                        href={normalizeShopLink(banner.cta_link)}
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

                {/* Products Grid (All Products or Selected Category / Search) */}
                <div>
                    <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
                        <h1 className="text-base sm:text-lg font-bold text-slate-900">
                            {activeSearch
                                ? `Search results for "${activeSearch}"`
                                : getCategoryDisplayTitle(activeCategory)}
                        </h1>
                        {(activeCategory || activeSearch) && (
                            <Link
                                href="/"
                                preserveScroll
                                className="text-xs font-bold text-purple-600 hover:text-purple-700 transition"
                            >
                                Clear filter
                            </Link>
                        )}
                    </div>

                    {productList.length === 0 ? (
                        <div className="text-center py-16 bg-white rounded-2xl border border-slate-100">
                            <p className="text-base font-bold text-slate-800">No products found</p>
                            <p className="text-xs text-slate-400 mt-1">
                                Try selecting a different category or clearing your search.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                            {productList.map((item) => (
                                item?.product ? (
                                    <ProductCard
                                        key={item.id}
                                        product={item.product}
                                        variant={item}
                                    />
                                ) : (
                                    <ProductCard key={item.id} product={item} />
                                )
                            ))}
                        </div>
                    )}

                    {nextPageUrl && (
                        <div ref={loadMoreRef} className="mt-6 flex justify-center py-4">
                            {isLoadingMore ? (
                                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 shadow-xs">
                                    <span className="w-3.5 h-3.5 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                                    <span>Loading more items...</span>
                                </div>
                            ) : (
                                <span className="text-xs text-slate-400">Scroll for more</span>
                            )}
                        </div>
                    )}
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
                                const imgUrl = optimizeImageUrl(shop.shop_image, { width: 480 });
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
                                                    width="260"
                                                    height="160"
                                                    loading="lazy"
                                                    decoding="async"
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
