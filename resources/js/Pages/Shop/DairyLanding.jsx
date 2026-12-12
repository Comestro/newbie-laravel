import React from 'react';
import { Head, Link } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import ProductCard from '../../Components/ProductCard';
import { ChevronRight, Leaf } from 'lucide-react';

export default function DairyLanding({ page, products = [], seoMeta = {} }) {
    return (
        <ShopLayout>
            <Head title={seoMeta?.title || page.title}>
                <meta head-key="description" name="description" content={seoMeta?.description || page.description} />
            </Head>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                <div className="bg-[#FFFDF9] rounded-3xl border border-[#E6DFD3] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2">
                        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-stone-500">
                            <Link href="/" className="hover:text-[#14532D] transition">
                                Home
                            </Link>
                            <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                            <span className="font-semibold text-stone-800">{page.label}</span>
                        </nav>
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] text-[10px] font-bold uppercase tracking-wider">
                                <Leaf className="w-3 h-3" />
                                Purnea Fresh Supply
                            </span>
                        </div>
                        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900">
                            {page.h1}
                        </h1>
                    </div>
                    <Link
                        href={`/?category=${encodeURIComponent(page.category_slug)}`}
                        className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#14532D] hover:bg-[#0D351D] text-white text-xs font-bold transition shrink-0"
                    >
                        View in Full Catalog &rarr;
                    </Link>
                </div>

                {products.length === 0 ? (
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-12 text-center text-sm text-stone-500">
                        No products are currently in stock for this category.{' '}
                        <Link href="/" className="text-[#14532D] font-bold hover:underline">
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
