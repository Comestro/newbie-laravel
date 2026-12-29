import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import CategoryIcon from '../../Components/CategoryIcon';
import { optimizeImageUrl, resolveImageUrl } from '../../utils/media';
import { ArrowLeft, ArrowRight, CheckCircle2, LayoutGrid, MapPin, Phone, Store, User, X } from 'lucide-react';

export default function Home({
    products,
    selectedCategory = null,
    filters = {},
    categories = [],
    banners = [],
    registeredShops = [],
    seoMeta = {},
}) {
    const [showAllCategories, setShowAllCategories] = useState(false);
    const activeCategory = filters.category || selectedCategory || null;
    const activeSearch = filters.search || '';
    const isFiltered = Boolean(activeCategory || activeSearch);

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
            <Head title={seoMeta?.title || (activeCategory ? `${activeCategory} - Fresh Dairy & Essentials` : 'Newbie Service - Milk & Dairy Products in Purnea, Bihar')}>
                <meta
                    head-key="description"
                    name="description"
                    content={seoMeta?.description || 'Buy fresh milk, dahi, curd, lassi, paneer and dairy products online in Purnea, Bihar. Explore Newbie Service for convenient dairy shopping and delivery.'}
                />
            </Head>

            <div className={`max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 ${isFiltered ? 'pt-3 pb-6 sm:py-5 space-y-4' : 'pt-3.5 pb-6 sm:py-6 space-y-5 sm:space-y-6'}`}>
                {/* Focused Filter Header (when category or search is active) */}
                {isFiltered ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <Link
                                    href="/"
                                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 flex items-center justify-center text-slate-700 shrink-0 transition"
                                    aria-label="Back to all products"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                </Link>
                                <div className="min-w-0">
                                    <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate leading-tight">
                                        {activeSearch
                                            ? `Results for "${activeSearch}"`
                                            : getCategoryDisplayTitle(activeCategory)}
                                    </h1>
                                    <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                                        {productList.length} {productList.length === 1 ? 'item' : 'items'} shown
                                    </p>
                                </div>
                            </div>

                            <Link
                                href="/"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0 transition"
                            >
                                <X className="w-3.5 h-3.5" />
                                <span>Clear</span>
                            </Link>
                        </div>

                        {/* Quick Category Switcher Tabs */}
                        {categories.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                                <button
                                    type="button"
                                    onClick={() => handleSelectCategory(null)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                                        !activeCategory
                                            ? 'bg-brand-700 border-brand-700 text-white'
                                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                    }`}
                                >
                                    All
                                </button>
                                {categories.map((cat) => {
                                    const slug = cat.slug || cat.name?.toLowerCase();
                                    const isSelected =
                                        activeCategory?.toLowerCase() === slug?.toLowerCase() ||
                                        activeCategory?.toLowerCase() === cat.name?.toLowerCase();
                                    return (
                                        <button
                                            key={`filter-tab-${cat.id || slug}`}
                                            type="button"
                                            onClick={() => handleSelectCategory(slug)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                                                isSelected
                                                    ? 'bg-brand-700 border-brand-700 text-white'
                                                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                            }`}
                                        >
                                            {cat.name}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Categories Section */}
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                                    Categories
                                </h2>
                                {categories.length > 5 && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAllCategories((prev) => !prev)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800 transition cursor-pointer"
                                    >
                                        <span>{showAllCategories ? 'Show Less' : 'View All'}</span>
                                        <ArrowRight className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            <div
                                className={
                                    showAllCategories
                                        ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5 sm:gap-3'
                                        : 'flex items-start gap-2.5 sm:gap-3 overflow-x-auto scrollbar-none pb-1'
                                }
                            >
                                <button
                                    type="button"
                                    onClick={() => handleSelectCategory(null)}
                                    className={`${showAllCategories ? 'w-full' : 'w-[76px] sm:w-[92px] shrink-0'} flex flex-col items-center group cursor-pointer`}
                                >
                                    <div className={`w-full aspect-square rounded-xl flex items-center justify-center p-2.5 overflow-hidden transition-colors border ${
                                        !activeCategory
                                            ? 'bg-brand-50 border-brand-700'
                                            : 'bg-white border-slate-200 group-hover:border-slate-300'
                                    }`}>
                                        <LayoutGrid className={`w-6 h-6 sm:w-7 sm:h-7 ${!activeCategory ? 'text-brand-700' : 'text-slate-500'}`} />
                                    </div>
                                    <span className={`mt-1.5 text-[11px] sm:text-xs text-center leading-tight line-clamp-2 ${
                                        !activeCategory ? 'text-brand-800 font-bold' : 'text-slate-700 font-medium group-hover:text-slate-900'
                                    }`}>
                                        All Items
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
                                            className={`${showAllCategories ? 'w-full' : 'w-[76px] sm:w-[92px] shrink-0'} flex flex-col items-center group cursor-pointer`}
                                        >
                                            <div className={`w-full aspect-square rounded-xl flex items-center justify-center p-2 overflow-hidden transition-colors border ${
                                                isSelected
                                                    ? 'bg-brand-50 border-brand-700'
                                                    : 'bg-white border-slate-200 group-hover:border-slate-300'
                                            }`}>
                                                <CategoryIcon
                                                    icon={cat.icon}
                                                    name={cat.name}
                                                    className="w-full h-full object-contain mix-blend-multiply"
                                                    textClassName="text-2xl sm:text-3xl"
                                                />
                                            </div>
                                            <span className={`mt-1.5 text-[11px] sm:text-xs text-center leading-tight line-clamp-2 ${
                                                isSelected ? 'text-brand-800 font-bold' : 'text-slate-700 font-medium group-hover:text-slate-900'
                                            }`}>
                                                {cat.name}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Dynamic Image Banners (Home view only) */}
                        {(() => {
                            const visibleBanners = banners.filter((b) => resolveImageUrl(b.banner_image));
                            if (visibleBanners.length === 0) {
                                return (
                                    <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                                                B2B Wholesale Portal
                                            </p>
                                            <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                                                Order stock directly at trade rates
                                            </h2>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                Browse available SKUs, select pack sizes, and submit orders for your shop or business.
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <Link
                                                href="/apply-to-retailer"
                                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold transition"
                                            >
                                                <span>Seller Account</span>
                                                <ArrowRight className="w-3.5 h-3.5" />
                                            </Link>
                                        </div>
                                    </div>
                                );
                            }

                            const count = visibleBanners.length;
                            const containerClass =
                                count === 1
                                    ? 'block'
                                    : count === 2
                                    ? 'flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1 md:grid md:grid-cols-2 md:overflow-visible md:pb-0'
                                    : count === 3
                                    ? 'flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1 md:grid md:grid-cols-3 md:overflow-visible md:pb-0'
                                    : 'flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-1';
                            const itemWidthClass =
                                count === 1
                                    ? 'w-full aspect-[8/3] max-h-60'
                                    : count <= 3
                                    ? 'shrink-0 w-[86%] sm:w-[62%] md:w-full aspect-[8/3]'
                                    : 'shrink-0 w-[86%] sm:w-[58%] md:w-[32.2%] aspect-[8/3]';

                            const aiBannerOverlayByImage = {
                                '/images/banners/milk-dairy-ai.jpg': {
                                    tag: 'Wholesale',
                                    title: 'Milk & Dairy',
                                    subtitle: 'Crates & bulk packs',
                                    dark: false,
                                },
                                '/images/banners/water-ai.jpg': {
                                    tag: 'Bulk Cases',
                                    title: 'Drinking Water',
                                    subtitle: 'Sealed wholesale pallet',
                                    dark: false,
                                },
                                '/images/banners/beverages-ai.jpg': {
                                    tag: 'Trade Rates',
                                    title: 'Lassi & Drinks',
                                    subtitle: 'Fast-moving retail stock',
                                    dark: true,
                                },
                            };

                            return (
                                <div className={containerClass}>
                                    {visibleBanners.map((banner) => {
                                        const bgImage = resolveImageUrl(banner.banner_image);
                                        const href = normalizeShopLink(banner.cta_link);
                                        const overlay = aiBannerOverlayByImage[banner.banner_image] || null;
                                        const isDark = Boolean(overlay?.dark);
                                        return (
                                            <Link
                                                key={banner.id}
                                                href={href}
                                                className={`${itemWidthClass} relative snap-start overflow-hidden rounded-xl border border-slate-200 block bg-white group`}
                                            >
                                                <img
                                                    src={bgImage}
                                                    alt={overlay?.title || 'Wholesale banner'}
                                                    className="w-full h-full object-cover"
                                                />
                                                {overlay && (
                                                    <div className="absolute inset-0 flex flex-col justify-center p-4 sm:p-5 max-w-[60%]">
                                                        <span className={`self-start text-[9px] sm:text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded mb-1.5 ${
                                                            isDark
                                                                ? 'bg-white/15 text-brand-100'
                                                                : 'bg-brand-100 text-brand-800'
                                                        }`}>
                                                            {overlay.tag}
                                                        </span>
                                                        <h3 className={`text-sm sm:text-base font-bold leading-tight ${
                                                            isDark ? 'text-white' : 'text-slate-900'
                                                        }`}>
                                                            {overlay.title}
                                                        </h3>
                                                        <p className={`text-[11px] mt-0.5 leading-snug ${
                                                            isDark ? 'text-slate-300' : 'text-slate-600'
                                                        }`}>
                                                            {overlay.subtitle}
                                                        </p>
                                                        <span className={`mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold ${
                                                            isDark ? 'text-brand-200' : 'text-brand-700'
                                                        }`}>
                                                            <span>View Stock</span>
                                                            <ArrowRight className="w-3 h-3" />
                                                        </span>
                                                    </div>
                                                )}
                                            </Link>
                                        );
                                    })}
                                </div>
                            );
                        })()}
                    </>
                )}

                {/* Products Section */}
                <div id="products-section" className="space-y-3.5">
                    {!isFiltered && (
                        <>
                            <div className="flex items-center justify-between gap-3">
                                <h1 className="text-base sm:text-lg font-bold text-slate-900">
                                    Wholesale Catalog
                                </h1>
                            </div>

                            {/* Filter Tabs */}
                            {categories.length > 0 && (
                                <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
                                    <button
                                        type="button"
                                        onClick={() => handleSelectCategory(null)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                                            !activeCategory
                                                ? 'bg-brand-700 border-brand-700 text-white'
                                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                        }`}
                                    >
                                        All
                                    </button>
                                    {categories.map((cat) => {
                                        const slug = cat.slug || cat.name?.toLowerCase();
                                        const isSelected =
                                            activeCategory?.toLowerCase() === slug?.toLowerCase() ||
                                            activeCategory?.toLowerCase() === cat.name?.toLowerCase();
                                        return (
                                            <button
                                                key={`pill-${cat.id || slug}`}
                                                type="button"
                                                onClick={() => handleSelectCategory(slug)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                                                    isSelected
                                                        ? 'bg-brand-700 border-brand-700 text-white'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                                }`}
                                            >
                                                {cat.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}

                    {productList.length === 0 ? (
                        <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
                            <p className="text-base font-bold text-slate-800">No products found</p>
                            <p className="text-xs text-slate-500 mt-1">
                                Try selecting a different category or clearing your search.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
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
                                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                    <span className="w-3.5 h-3.5 border-2 border-brand-700 border-t-transparent rounded-full animate-spin" />
                                    <span>Loading more items...</span>
                                </div>
                            ) : (
                                <span className="text-xs text-slate-400">Scroll for more</span>
                            )}
                        </div>
                    )}
                </div>

                {/* Registered Partner Shops (Home view only) */}
                {!isFiltered && registeredShops.length > 0 && (
                    <section className="pt-4 border-t border-slate-200/80">
                        <div className="flex items-end justify-between gap-3 mb-3.5">
                            <div>
                                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                                    <Store className="w-4 h-4 text-brand-700" />
                                    <span>Registered Partner Shops</span>
                                </h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Verified retail outlets ordering through Newbie
                                </p>
                            </div>
                            <span className="shrink-0 text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                                {registeredShops.length} {registeredShops.length === 1 ? 'shop' : 'shops'}
                            </span>
                        </div>

                        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-3 px-3 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:overflow-visible scrollbar-none">
                            {registeredShops.map((shop) => {
                                const imgUrl = optimizeImageUrl(shop.shop_image, { width: 480 });
                                const initials = (shop.shop_name || 'S')
                                    .split(/\s+/)
                                    .filter(Boolean)
                                    .slice(0, 2)
                                    .map((w) => w[0]?.toUpperCase())
                                    .join('');

                                return (
                                    <Link
                                        key={shop.id}
                                        href={shop.url || `/partner-shops/${shop.id}`}
                                        className="snap-start min-w-[240px] w-[78vw] max-w-[280px] sm:w-auto sm:min-w-0 sm:max-w-none shrink-0 bg-white rounded-xl border border-slate-200 hover:border-brand-600/60 active:bg-slate-50 overflow-hidden text-left transition-colors group cursor-pointer flex flex-col"
                                    >
                                        <div className="aspect-[16/9] w-full bg-brand-50/70 relative overflow-hidden flex items-center justify-center border-b border-slate-100">
                                            {imgUrl ? (
                                                <img
                                                    src={imgUrl}
                                                    alt={shop.shop_name}
                                                    width="320"
                                                    height="180"
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex flex-col items-center justify-center gap-1.5 select-none">
                                                    <span className="w-12 h-12 rounded-xl bg-white border border-brand-200 text-brand-700 font-bold text-base flex items-center justify-center">
                                                        {initials}
                                                    </span>
                                                    <span className="text-[10px] font-semibold text-brand-700/80 uppercase tracking-wider">
                                                        Partner Outlet
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="p-3.5 flex flex-col flex-1 gap-2">
                                            <div className="space-y-1">
                                                <div className="flex items-start justify-between gap-2">
                                                    <p className="text-[13px] font-bold text-slate-900 leading-snug line-clamp-1 group-hover:text-brand-800 transition">
                                                        {shop.shop_name}
                                                    </p>
                                                    <CheckCircle2
                                                        className="w-4 h-4 text-brand-700 shrink-0 mt-0.5"
                                                        title="Verified Partner Shop"
                                                    />
                                                </div>

                                                {shop.owner_name && (
                                                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate">
                                                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                                                        <span className="truncate">{shop.owner_name}</span>
                                                    </p>
                                                )}

                                                {shop.shop_address && (
                                                    <p className="text-[11px] text-slate-500 flex items-start gap-1.5 leading-snug line-clamp-2">
                                                        <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                                                        <span>{shop.shop_address}</span>
                                                    </p>
                                                )}
                                            </div>

                                            <div className="mt-auto pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                                                <span className="font-semibold text-brand-700 group-hover:text-brand-800 inline-flex items-center gap-1">
                                                    View Details
                                                    <ArrowRight className="w-3 h-3" />
                                                </span>
                                                <span className="text-[10px] font-semibold text-slate-500">
                                                    Verified
                                                </span>
                                            </div>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>
        </ShopLayout>
    );
}
