import React from 'react';
import { Head, Link } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import { optimizeImageUrl, resolveImageUrl } from '../../utils/media';
import {
    ArrowLeft,
    ArrowRight,
    CalendarCheck,
    CheckCircle2,
    ChevronRight,
    MapPin,
    Phone,
    Share2,
    Store,
    User,
} from 'lucide-react';

export default function PartnerShopShow({ shop, otherShops = [], seoMeta = {} }) {
    const heroImage = resolveImageUrl(shop.shop_image);
    const initials = (shop.shop_name || 'S')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('');

    const handleShare = async () => {
        const shareUrl = shop.url || window.location.href;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: shop.shop_name,
                    text: `${shop.shop_name} — Verified Partner Shop`,
                    url: shareUrl,
                });
                return;
            } catch (err) {
                if (err?.name === 'AbortError') return;
            }
        }
        try {
            await navigator.clipboard.writeText(shareUrl);
        } catch {
            // Ignore clipboard errors in restricted contexts
        }
    };

    return (
        <ShopLayout>
            <Head title={seoMeta?.title || `${shop.shop_name} - Verified Partner Shop`}>
                <meta
                    head-key="description"
                    name="description"
                    content={seoMeta?.description || `Visit ${shop.shop_name}, a verified retail partner shop.`}
                />
                {Array.isArray(seoMeta?.keywords) && seoMeta.keywords.length > 0 && (
                    <meta
                        head-key="keywords"
                        name="keywords"
                        content={seoMeta.keywords.join(', ')}
                    />
                )}
            </Head>

            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
                {/* Top Back + Breadcrumb Bar */}
                <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0 transition"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back</span>
                        </Link>
                        <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                            <Link href="/" className="hover:text-brand-700 transition">
                                Home
                            </Link>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate font-semibold text-slate-800">{shop.shop_name}</span>
                        </nav>
                    </div>

                    <button
                        type="button"
                        onClick={handleShare}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0 transition cursor-pointer"
                    >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share</span>
                    </button>
                </div>

                {/* Main Shop Detail Section */}
                <article className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                    {/* Image Column */}
                    <div className="lg:col-span-6 bg-brand-50/70 border-b lg:border-b-0 lg:border-r border-slate-200 flex items-center justify-center aspect-[16/10] lg:aspect-auto lg:min-h-[340px]">
                        {heroImage ? (
                            <img
                                src={heroImage}
                                alt={shop.shop_name}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-2 py-12 select-none">
                                <span className="w-16 h-16 rounded-xl bg-white border border-brand-200 text-brand-700 font-bold text-xl flex items-center justify-center">
                                    {initials}
                                </span>
                                <span className="text-[11px] font-semibold text-brand-700 uppercase tracking-wider">
                                    Partner Outlet
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Details Column */}
                    <div className="lg:col-span-6 p-5 sm:p-7 flex flex-col justify-between gap-6">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-brand-50 text-brand-800 border border-brand-200">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-brand-700" />
                                    <span>Verified Partner Shop</span>
                                </span>

                                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                                    {shop.shop_name}
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                                    Authorized retail partner outlet sourcing wholesale dairy and everyday stock directly through Newbie Service.
                                </p>
                            </div>

                            <dl className="divide-y divide-slate-100 border-t border-b border-slate-100 text-xs sm:text-[13px]">
                                {shop.owner_name && (
                                    <div className="py-3 flex items-start gap-3">
                                        <User className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
                                        <div>
                                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                Proprietor
                                            </dt>
                                            <dd className="font-semibold text-slate-900 mt-0.5">
                                                {shop.owner_name}
                                            </dd>
                                        </div>
                                    </div>
                                )}

                                {shop.shop_address && (
                                    <div className="py-3 flex items-start gap-3">
                                        <MapPin className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
                                        <div>
                                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                Address
                                            </dt>
                                            <dd className="font-medium text-slate-800 mt-0.5 leading-relaxed">
                                                {shop.shop_address}
                                            </dd>
                                        </div>
                                    </div>
                                )}

                                {shop.phone && (
                                    <div className="py-3 flex items-start gap-3">
                                        <Phone className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
                                        <div>
                                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                Contact Number
                                            </dt>
                                            <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                                                {shop.phone}
                                            </dd>
                                        </div>
                                    </div>
                                )}

                                {shop.approved_at && (
                                    <div className="py-3 flex items-start gap-3">
                                        <CalendarCheck className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" />
                                        <div>
                                            <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                                Partner Since
                                            </dt>
                                            <dd className="font-semibold text-slate-900 mt-0.5">
                                                {shop.approved_at}
                                            </dd>
                                        </div>
                                    </div>
                                )}
                            </dl>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5">
                            <Link
                                href="/"
                                className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-brand-700 hover:bg-brand-800 active:bg-brand-800 text-white text-xs font-semibold transition"
                            >
                                <span>Browse Wholesale Catalog</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                            <Link
                                href="/apply-to-retailer"
                                className="inline-flex items-center justify-center h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                            >
                                Become a Partner
                            </Link>
                        </div>
                    </div>
                </article>

                {/* Other Partner Shops */}
                {otherShops.length > 0 && (
                    <section className="pt-2 space-y-3.5">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                                <Store className="w-4 h-4 text-brand-700" />
                                <span>Other Partner Shops</span>
                            </h2>
                            <Link href="/" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
                                View Home →
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {otherShops.map((other) => {
                                const imgUrl = optimizeImageUrl(other.shop_image, { width: 480 });
                                return (
                                    <Link
                                        key={other.id}
                                        href={other.url}
                                        className="bg-white rounded-xl border border-slate-200 hover:border-brand-600/60 overflow-hidden transition-colors group flex flex-col"
                                    >
                                        <div className="aspect-[16/9] bg-brand-50/70 border-b border-slate-100 overflow-hidden flex items-center justify-center">
                                            {imgUrl ? (
                                                <img
                                                    src={imgUrl}
                                                    alt={other.shop_name}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <Store className="w-7 h-7 text-brand-700/40" />
                                            )}
                                        </div>
                                        <div className="p-3 space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-xs font-bold text-slate-900 truncate group-hover:text-brand-800">
                                                    {other.shop_name}
                                                </p>
                                                <CheckCircle2 className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                                            </div>
                                            {other.shop_address && (
                                                <p className="text-[11px] text-slate-500 line-clamp-1">
                                                    {other.shop_address}
                                                </p>
                                            )}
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
