import React from 'react';
import { Head, Link } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import { CheckCircle2 } from 'lucide-react';

export default function OrderSuccess({ orderNumber }) {
    return (
        <ShopLayout>
            <Head title="Order Confirmed - Newbie Service" />

            <div className="min-h-[calc(100vh-160px)] flex items-center justify-center px-4 py-12">
                <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 overflow-hidden p-8 text-center">
                    {/* Icon */}
                    <div className="w-14 h-14 mx-auto rounded-lg bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center mb-4">
                        <CheckCircle2 className="w-7 h-7" />
                    </div>

                    <h1 className="text-xl font-bold text-slate-900 mb-1.5">
                        Order Placed
                    </h1>

                    <p className="text-xs text-slate-500 mb-5 leading-relaxed">
                        Your wholesale order has been confirmed and queued for dispatch.
                    </p>

                    {/* Order ID */}
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 mb-5">
                        <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">
                            Order Reference ID
                        </p>
                        <p className="text-base font-bold text-brand-800 font-mono">
                            #{orderNumber}
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                        <Link
                            href="/"
                            className="flex-1 bg-brand-700 hover:bg-brand-800 text-white py-2.5 rounded-lg font-semibold text-xs transition"
                        >
                            Back to Catalog
                        </Link>

                        <Link
                            href="/my-orders"
                            className="flex-1 border border-slate-200 py-2.5 rounded-lg font-semibold text-xs text-slate-700 hover:bg-slate-50 transition"
                        >
                            View Orders
                        </Link>
                    </div>
                </div>
            </div>
        </ShopLayout>
    );
}
