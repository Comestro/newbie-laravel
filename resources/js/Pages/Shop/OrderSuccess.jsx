import React from 'react';
import { Head, Link } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import { CheckCircle2, ArrowRight, Package } from 'lucide-react';

export default function OrderSuccess({ orderNumber }) {
    return (
        <ShopLayout>
            <Head title="Order Confirmed - Newbie Service" />

            <div className="min-h-[calc(100vh-180px)] flex items-center justify-center px-4 py-12">
                <div className="w-full max-w-md bg-[#FFFDF9] rounded-3xl border border-[#E6DFD3] shadow-sm overflow-hidden p-8 text-center">
                    {/* Icon */}
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-[#EDF5F0] border border-[#D5E8DC] text-[#14532D] flex items-center justify-center mb-5">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>

                    <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase tracking-wider mb-3">
                        Order Placed
                    </span>

                    <h1 className="font-display text-2xl font-semibold text-stone-900 mb-2">
                        Thank you for your order!
                    </h1>

                    <p className="text-xs text-stone-500 mb-6 leading-relaxed">
                        Your fresh dairy order has been confirmed and queued for dispatch from our Purnea hub.
                    </p>

                    {/* Order ID */}
                    <div className="bg-[#FAF7F2] border border-[#E6DFD3] rounded-2xl p-4 mb-6">
                        <p className="text-[10px] uppercase tracking-wider text-stone-400 font-bold mb-1">
                            Order Reference ID
                        </p>
                        <p className="text-lg font-extrabold text-[#14532D] font-mono">
                            #{orderNumber}
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                        <Link
                            href="/"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#14532D] hover:bg-[#0D351D] text-white py-2.5 px-4 rounded-xl font-bold text-xs transition"
                        >
                            <span>Continue Shopping</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>

                        <Link
                            href="/my-orders"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 border border-[#E6DFD3] bg-white py-2.5 px-4 rounded-xl font-bold text-xs text-stone-700 hover:bg-[#F4EFE6] transition"
                        >
                            <Package className="w-3.5 h-3.5" />
                            <span>View My Orders</span>
                        </Link>
                    </div>
                </div>
            </div>
        </ShopLayout>
    );
}
