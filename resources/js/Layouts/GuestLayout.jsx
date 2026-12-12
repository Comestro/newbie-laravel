import React from 'react';
import { Link } from '@inertiajs/react';
import FlashMessages from '../Components/FlashMessages';
import { ArrowLeft, Leaf } from 'lucide-react';

export default function GuestLayout({ children, title, description }) {
    return (
        <div className="min-h-screen flex flex-col justify-center items-center bg-[#FAF7F2] p-4 sm:p-6 font-sans relative overflow-hidden">
            {/* Subtle ambient dairy warmth */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full bg-[#EDF5F0] blur-3xl opacity-80" />
                <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#FEF3C7] blur-3xl opacity-60" />
            </div>

            <FlashMessages />

            <main className="relative w-full max-w-md z-10">
                <div className="mb-4">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#14532D] transition"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Storefront</span>
                    </Link>
                </div>

                <div className="bg-[#FFFDF9] border border-[#E6DFD3] rounded-3xl p-6 sm:p-8 shadow-sm">
                    <div className="text-center mb-6">
                        <Link href="/" className="inline-flex items-center justify-center mb-4">
                            <img src="/logo.png" alt="Newbie" width="185" height="40" fetchPriority="high" className="h-9 w-auto" />
                        </Link>
                        <div className="flex justify-center mb-2.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] border border-[#D5E8DC] text-[#14532D] text-[10px] font-bold uppercase tracking-wider">
                                <Leaf className="w-3 h-3" />
                                Fresh Dairy Portal
                            </span>
                        </div>
                        {title && <h2 className="font-display text-2xl font-semibold tracking-tight text-stone-900">{title}</h2>}
                        {description && <p className="text-xs text-stone-500 mt-1 leading-relaxed">{description}</p>}
                    </div>

                    {children}
                </div>
            </main>
        </div>
    );
}
