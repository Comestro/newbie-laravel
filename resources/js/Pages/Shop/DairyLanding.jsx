import React from 'react';
import { Head, Link } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import { ChevronRight } from 'lucide-react';

export default function DairyLanding({ page, products = [], seoMeta = {} }) {
    return (
        <ShopLayout>
            <Head title={seoMeta?.title || page.title}>
                <meta head-key="description" name="description" content={seoMeta?.description || page.description} />
            </Head>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
                            <Link href="/" className="hover:text-purple-600 transition">
                                Home
                            </Link>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            <span className="font-semibold text-slate-800">{page.label}</span>
                        </nav>
                        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                            {page.h1}
                        </h1>
                    </div>
                    <Link
                        href={`/?category=${encodeURIComponent(page.category_slug)}`}
                        className="text-xs font-semibold text-purple-600 hover:text-purple-700"
                    >
                        View in Full Catalog &rarr;
                    </Link>
                </div>

                {products.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-sm text-slate-500">
                        No products are currently in stock for this category.{' '}
                        <Link href="/" className="text-purple-600 font-semibold hover:underline">
                            Browse all products
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                        {products.map((variant) => (
                            <ProductCard
                                key={variant.id}
                                product={variant.product}
                                variant={variant}
                                categoryName={variant.product?.category?.name || ''}
                            />
                        ))}
                    </div>
                )}
            </div>
        </ShopLayout>
    );
}
