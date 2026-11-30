import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import CategoryIcon from '../../Components/CategoryIcon';

export default function Catalog({ products, filters = {}, categories = [] }) {
    const currentCategory = filters.category || null;

    const handleSelectCategory = (cat) => {
        // Clear search when selecting a category
        router.get('/catalog', {
            category: cat || undefined,
        }, { preserveState: false });
    };

    const initialList = products?.data || (Array.isArray(products) ? products : []);
    const [productList, setProductList] = useState(initialList);
    const [nextPageUrl, setNextPageUrl] = useState(products?.next_page_url || null);
    const [totalCount, setTotalCount] = useState(products?.total ?? initialList.length);
    const [isLoadingMore, setIsLoadingMore] = useState(false);

    const loadMoreRef = useRef(null);
    const loadingRef = useRef(false);

    useEffect(() => {
        const list = products?.data || (Array.isArray(products) ? products : []);
        setProductList(list);
        setNextPageUrl(products?.next_page_url || null);
        setTotalCount(products?.total ?? list.length);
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
            if (typeof data?.total === 'number') {
                setTotalCount(data.total);
            }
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

    return (
        <ShopLayout>
            <Head title="Catalog - Newbie Service" />

            <div className="min-h-[calc(100vh-64px)] bg-slate-50/60 flex">
                {/* Desktop Sidebar */}
                <div className="w-60 bg-white border-r border-slate-100 shrink-0 hidden md:block self-start sticky top-16 max-h-[calc(100vh-64px)] overflow-y-auto scrollbar-none p-4">
                    <button
                        type="button"
                        onClick={() => handleSelectCategory(null)}
                        className={`flex items-center gap-2.5 w-full px-3 py-2.5 border rounded-xl mb-4 transition-all cursor-pointer ${
                            !currentCategory
                                ? 'border-purple-500 bg-purple-50/70 text-purple-700'
                                : 'border-slate-100 text-slate-600 hover:border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        <span className="text-lg">🛒</span>
                        <span className="text-xs font-bold uppercase tracking-wider">All Products</span>
                    </button>

                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2 px-1">
                        Select Category
                    </div>

                    <div className="space-y-1">
                        {categories.map((cat) => {
                            const catVal = cat.name || cat.value || '';
                            const catSlug = cat.slug || catVal.toLowerCase();
                            const isSelected =
                                currentCategory?.toLowerCase() === catSlug.toLowerCase() ||
                                currentCategory?.toLowerCase() === catVal.toLowerCase();
                            const depth = cat.depth || 0;
                            return (
                                <button
                                    key={cat.id || catVal}
                                    type="button"
                                    onClick={() => handleSelectCategory(catSlug)}
                                    style={depth > 0 ? { paddingLeft: `${12 + depth * 12}px` } : undefined}
                                    className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold transition cursor-pointer ${
                                        isSelected
                                            ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                                    }`}
                                >
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center p-1 shrink-0 overflow-hidden transition-colors ${
                                        isSelected ? 'bg-white' : 'bg-[#eef3fb]'
                                    }`}>
                                        <CategoryIcon
                                            icon={cat.icon}
                                            name={catVal}
                                            className="w-full h-full object-contain mix-blend-multiply"
                                            textClassName="text-sm"
                                        />
                                    </div>
                                    <span className={`truncate ${depth > 0 ? 'text-[11px] font-medium' : ''}`}>
                                        {catVal}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex-1 min-w-0 p-3 sm:p-6 lg:p-8">
                    {/* Mobile Category Nav */}
                    <div className="md:hidden mb-4 overflow-x-auto pb-1 scrollbar-none">
                        <div className="flex space-x-2">
                            <button
                                type="button"
                                onClick={() => handleSelectCategory(null)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                                    !currentCategory
                                        ? 'bg-purple-600 text-white border-purple-600'
                                        : 'bg-white border-slate-200 text-slate-600'
                                }`}
                            >
                                All
                            </button>

                            {categories.map((cat) => {
                                const catVal = cat.name || cat.value || '';
                                const catSlug = cat.slug || catVal.toLowerCase();
                                const isSelected =
                                    currentCategory?.toLowerCase() === catSlug.toLowerCase() ||
                                    currentCategory?.toLowerCase() === catVal.toLowerCase();
                                return (
                                    <button
                                        key={cat.id || catVal}
                                        type="button"
                                        onClick={() => handleSelectCategory(catSlug)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border flex items-center gap-1.5 transition ${
                                            isSelected
                                                ? 'bg-purple-600 text-white border-purple-600'
                                                : 'bg-white border-slate-200 text-slate-600'
                                        }`}
                                    >
                                        <div className={`w-5 h-5 rounded-md flex items-center justify-center p-0.5 shrink-0 overflow-hidden ${
                                            isSelected ? 'bg-white' : 'bg-[#eef3fb]'
                                        }`}>
                                            <CategoryIcon
                                                icon={cat.icon}
                                                name={catVal}
                                                className="w-full h-full object-contain mix-blend-multiply"
                                                textClassName="text-xs"
                                            />
                                        </div>
                                        <span>{catVal}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Header */}
                    <div className="mb-4 sm:mb-6">
                        <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                            {filters.search ? (
                                `Search results for "${filters.search}"`
                            ) : currentCategory ? (
                                currentCategory.charAt(0).toUpperCase() + currentCategory.slice(1)
                            ) : (
                                'All Products'
                            )}
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Showing {productList.length} of {totalCount} items
                        </p>
                    </div>

                    {/* Products Grid */}
                    {productList.length === 0 ? (
                        <div className="text-center py-20 bg-white rounded-2xl border border-slate-100">
                            <p className="text-base font-bold text-slate-800">No products found</p>
                            <p className="text-xs text-slate-400 mt-1">Try selecting a different category or clearing your search.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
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

                    {/* Infinite Scroll Sentinel */}
                    {nextPageUrl && (
                        <div ref={loadMoreRef} className="mt-8 flex justify-center py-4">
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
            </div>
        </ShopLayout>
    );
}
