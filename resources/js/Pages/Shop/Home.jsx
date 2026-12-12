import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, router, usePage } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import CategoryIcon from '../../Components/CategoryIcon';
import { optimizeImageUrl, resolveImageUrl } from '../../utils/media';
import {
    ArrowRight,
    Banknote,
    BookOpen,
    CheckCircle2,
    Clock,
    Coins,
    MapPin,
    Package,
    Phone,
    ShieldCheck,
    Store,
    Truck,
    User,
    X,
    Zap,
} from 'lucide-react';

export default function Home({
    products,
    selectedCategory = null,
    filters = {},
    categories = [],
    banners = [],
    registeredShops = [],
    seoMeta = {},
}) {
    const { auth, businessConfig } = usePage().props;
    const user = auth?.user;
    const storeName = businessConfig?.store_name || 'Newbie Service';

    const [selectedShop, setSelectedShop] = useState(null);
    const activeCategory = filters.category || selectedCategory || null;
    const activeSearch = filters.search || '';
    const activeSort = filters.sort || 'default';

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

    const updateFilters = (overrides = {}) => {
        const nextCategory = overrides.category !== undefined ? overrides.category : activeCategory;
        const nextSort = overrides.sort !== undefined ? overrides.sort : activeSort;
        const query = {};
        if (nextCategory) query.category = nextCategory;
        if (activeSearch) query.search = activeSearch;
        if (nextSort && nextSort !== 'default') query.sort = nextSort;

        router.get('/', query, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleSelectCategory = (slug) => {
        const toggled = activeCategory?.toLowerCase() === slug?.toLowerCase() ? null : slug;
        updateFilters({ category: toggled });
    };

    const getCategoryDisplayTitle = (cat) => {
        if (!cat) return 'All Products';
        const found = categories.find(
            (c) => c.name?.toLowerCase() === cat?.toLowerCase() || c.slug?.toLowerCase() === cat?.toLowerCase()
        );
        if (found) return found.name;
        const upper = (cat || '').toUpperCase();
        if (upper === 'MILK') return 'Milk & Dairy';
        if (upper === 'WATER') return 'Water & Hydration';
        if (upper === 'BEVERAGES') return 'Beverages & Soft Drinks';
        return cat;
    };

    const normalizeShopLink = (link) => {
        if (!link) return '/';
        return link.replace(/^\/catalog(?=\?|$)/, '/');
    };

    const primaryCta = user?.is_retailer
        ? { label: 'Open Quick Order Pad', href: '/retailer/dashboard', icon: Zap }
        : user?.can_access_admin
          ? { label: 'Open Admin Console', href: '/admin/dashboard', icon: ShieldCheck }
          : { label: 'Retailer Khata Login', href: '/login', icon: BookOpen };

    const PrimaryCtaIcon = primaryCta.icon;

    return (
        <ShopLayout>
            <Head
                title={
                    seoMeta?.title ||
                    (activeCategory
                        ? `${activeCategory} - ${storeName}`
                        : `${storeName} - Milk, Dairy & Wholesale Distribution in Purnea, Bihar`)
                }
            >
                <meta
                    head-key="description"
                    name="description"
                    content={
                        seoMeta?.description ||
                        `Buy fresh milk, dahi, curd, lassi, paneer, packaged water and wholesale dairy supplies from ${storeName} in Purnea, Bihar.`
                    }
                />
            </Head>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
                {/* Split Hero Section (unfiltered home) */}
                {!activeCategory && !activeSearch && (
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                        {/* Left Editorial / Action Card */}
                        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-2xs p-6 sm:p-9 flex flex-col justify-between gap-6">
                            <div className="space-y-4">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                    <span>{storeName} • Purnea, Bihar</span>
                                </div>

                                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
                                    Fresh dairy &amp; wholesale distribution, built around a cash-first Khata.
                                </h1>

                                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                                    Daily cold-chain delivery of milk, dahi, paneer, and packaged water for households
                                    and retail partners—with transparent MOQs, running Khata balances, and coin rewards
                                    on cash settlements.
                                </p>

                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Link
                                        href={primaryCta.href}
                                        className="min-h-[46px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold inline-flex items-center gap-2 transition shadow-xs"
                                    >
                                        <PrimaryCtaIcon className="w-4 h-4 text-emerald-400" />
                                        <span>{primaryCta.label}</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </Link>

                                    {!user ? (
                                        <Link
                                            href="/register"
                                            className="min-h-[46px] px-5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition"
                                        >
                                            <Store className="w-4 h-4 text-emerald-600" />
                                            <span>Become a Retailer</span>
                                        </Link>
                                    ) : (
                                        <a
                                            href="#catalog"
                                            className="min-h-[46px] px-5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-sm font-bold inline-flex items-center gap-2 transition"
                                        >
                                            <span>Browse Catalog</span>
                                        </a>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3 pt-5 border-t border-slate-100">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                                        <Clock className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-900 truncate">Morning Batch</p>
                                        <p className="text-[11px] text-slate-500 truncate">Daily fresh dispatch</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                                        <ShieldCheck className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-900 truncate">Authorised Stock</p>
                                        <p className="text-[11px] text-slate-500 truncate">Cold-chain handled</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                                        <Truck className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-900 truncate">Free &gt; ₹199</p>
                                        <p className="text-[11px] text-slate-500 truncate">Fast Purnea delivery</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Dark-Slate B2B Khata Snapshot Panel */}
                        <div className="lg:col-span-5 bg-slate-900 text-white rounded-3xl border border-slate-800 shadow-sm p-6 sm:p-7 flex flex-col justify-between gap-5">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                                        B2B Partner Platform
                                    </span>
                                    <h2 className="text-lg font-extrabold text-white mt-0.5">
                                        Built for Kirana &amp; Dairy Retailers
                                    </h2>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
                                    Khata Live
                                </span>
                            </div>

                            <div className="space-y-3">
                                <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-400 flex items-center justify-center shrink-0">
                                        <Banknote className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-bold text-white">Running Khata Passbook</p>
                                            <span className="text-[11px] font-bold text-emerald-400 tabular-nums">
                                                Due / Advance
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            Pay partial cash (creates Due) or pay extra anytime (creates Advance).
                                        </p>
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/25 text-sky-300 flex items-center justify-center shrink-0">
                                        <Zap className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-bold text-white">Single-Screen Order Pad</p>
                                            <span className="text-[11px] font-bold text-sky-300 tabular-nums">
                                                Custom MOQ
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            Tap + to jump straight to your shop&apos;s MOQ or type quantities directly.
                                        </p>
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-400 flex items-center justify-center shrink-0">
                                        <Coins className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-bold text-white">Cash Settlement Coins</p>
                                            <span className="text-[11px] font-bold text-amber-400 tabular-nums">
                                                Bonus Multipliers
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            Coins are awarded strictly on verified cash &amp; payment receipts.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                                <span className="text-slate-400">Need wholesale rates?</span>
                                <Link
                                    href={user?.is_retailer ? '/retailer/dashboard' : '/apply-to-retailer'}
                                    className="font-bold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                                >
                                    <span>{user?.is_retailer ? 'Go to Order Pad' : 'Apply for Retailer KYC'}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>
                    </section>
                )}

                {/* Categories Filter Bar */}
                {categories.length > 0 && (
                    <section className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Shop by Category
                            </h2>
                            {activeCategory && (
                                <button
                                    type="button"
                                    onClick={() => handleSelectCategory(null)}
                                    className="text-xs font-bold text-slate-900 hover:underline cursor-pointer"
                                >
                                    Show All
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2.5 overflow-x-auto scrollbar-none pb-1">
                            <button
                                type="button"
                                onClick={() => handleSelectCategory(null)}
                                className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-2 shrink-0 transition cursor-pointer ${
                                    !activeCategory
                                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                <span>🥛</span>
                                <span>All Products</span>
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
                                        className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 shrink-0 transition cursor-pointer ${
                                            isSelected
                                                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                        }`}
                                    >
                                        <span className="w-5 h-5 flex items-center justify-center shrink-0">
                                            <CategoryIcon
                                                icon={cat.icon}
                                                name={cat.name}
                                                className="w-5 h-5 object-contain"
                                                textClassName="text-base"
                                            />
                                        </span>
                                        <span>{cat.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* Dynamic Image Banners */}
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
                        <section className="flex gap-4 overflow-x-auto scrollbar-none snap-x pb-1">
                            {visibleBanners.map((banner) => {
                                const bgImage = resolveImageUrl(banner.banner_image);
                                return (
                                    <Link
                                        key={banner.id}
                                        href={normalizeShopLink(banner.cta_link)}
                                        className={`${itemWidthClass} snap-start overflow-hidden rounded-2xl border border-slate-200 shadow-2xs block bg-white`}
                                    >
                                        <img
                                            src={bgImage}
                                            alt="Banner"
                                            className="w-full h-full object-cover hover:scale-[1.02] transition duration-300"
                                        />
                                    </Link>
                                );
                            })}
                        </section>
                    );
                })()}

                {/* Catalog Grid */}
                <section id="catalog" className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-baseline gap-2.5">
                            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                                {activeSearch
                                    ? `Search results for "${activeSearch}"`
                                    : getCategoryDisplayTitle(activeCategory)}
                            </h2>
                            <span className="text-xs font-bold text-slate-400 tabular-nums">
                                ({productList.length})
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            {(activeCategory || activeSearch) && (
                                <Link
                                    href="/"
                                    preserveScroll
                                    className="min-h-[40px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 inline-flex items-center"
                                >
                                    Clear filter
                                </Link>
                            )}

                            <select
                                value={activeSort}
                                onChange={(e) => updateFilters({ sort: e.target.value })}
                                className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:border-slate-900 focus:outline-none"
                                aria-label="Sort products"
                            >
                                <option value="default">Sort: Featured</option>
                                <option value="price_low">Price: Low to High</option>
                                <option value="price_high">Price: High to Low</option>
                                <option value="popular">Popular</option>
                                <option value="newest">Newest</option>
                            </select>
                        </div>
                    </div>

                    {productList.length === 0 ? (
                        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
                            <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                            <p className="text-base font-bold text-slate-900">No products found</p>
                            <p className="text-xs text-slate-500 mt-1">
                                Try selecting a different category or clearing your search.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                            {productList.map((item) =>
                                item?.product ? (
                                    <ProductCard key={item.id} product={item.product} variant={item} />
                                ) : (
                                    <ProductCard key={item.id} product={item} />
                                )
                            )}
                        </div>
                    )}

                    {nextPageUrl && (
                        <div ref={loadMoreRef} className="mt-6 flex justify-center py-4">
                            {isLoadingMore ? (
                                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 shadow-2xs">
                                    <span className="w-3.5 h-3.5 border-2 border-slate-900 border-t-transparent rounded-full animate-spin" />
                                    <span>Loading more items...</span>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={fetchNextPage}
                                    className="min-h-[40px] px-4 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                >
                                    Load More
                                </button>
                            )}
                        </div>
                    )}
                </section>

                {/* Registered Partner Shops */}
                {registeredShops.length > 0 && (
                    <section className="pt-2 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
                                <Store className="w-5 h-5 text-emerald-600" />
                                <span>Registered Partner Shops</span>
                            </h2>
                            <span className="text-xs font-medium text-slate-400">Click a shop to view details</span>
                        </div>

                        <div className="flex overflow-x-auto scrollbar-none pb-2 gap-4">
                            {registeredShops.map((shop) => {
                                const imgUrl = optimizeImageUrl(shop.shop_image, { width: 480 });
                                return (
                                    <button
                                        key={shop.id}
                                        type="button"
                                        onClick={() => setSelectedShop(shop)}
                                        className="min-w-[230px] w-[230px] sm:min-w-[260px] sm:w-[260px] shrink-0 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 shadow-2xs overflow-hidden text-left transition group cursor-pointer"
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
                                            <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 className="w-3 h-3" />
                                                <span>Verified</span>
                                            </span>
                                        </div>
                                        <div className="p-3.5 space-y-0.5">
                                            <p className="text-sm font-bold text-slate-900 truncate">{shop.shop_name}</p>
                                            {shop.shop_address && (
                                                <p className="text-xs text-slate-500 truncate">{shop.shop_address}</p>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>

            {/* Partner Shop Detail Modal */}
            {selectedShop &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4"
                        onClick={() => setSelectedShop(null)}
                    >
                        <div
                            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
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
                                    className="absolute top-3 right-3 min-h-[36px] min-w-[36px] rounded-full bg-white/95 hover:bg-white text-slate-700 flex items-center justify-center shadow-xs cursor-pointer border border-slate-200"
                                    aria-label="Close"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                <div>
                                    <h3 className="text-base font-extrabold text-slate-900">{selectedShop.shop_name}</h3>
                                    <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Verified Partner Shop</span>
                                    </span>
                                </div>

                                <div className="space-y-2.5 text-xs text-slate-600 pt-3 border-t border-slate-200">
                                    {selectedShop.owner_name && (
                                        <div className="flex items-center gap-2.5">
                                            <User className="w-4 h-4 text-slate-500 shrink-0" />
                                            <span>
                                                <strong className="text-slate-900">Proprietor:</strong>{' '}
                                                {selectedShop.owner_name}
                                            </span>
                                        </div>
                                    )}
                                    {selectedShop.shop_address && (
                                        <div className="flex items-start gap-2.5">
                                            <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                                            <span>{selectedShop.shop_address}</span>
                                        </div>
                                    )}
                                    {selectedShop.phone && (
                                        <div className="flex items-center gap-2.5">
                                            <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                                            <span className="font-mono font-bold text-slate-900 tabular-nums">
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
