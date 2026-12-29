import React from 'react';
import { Link } from '@inertiajs/react';
import FlashMessages from '../Components/FlashMessages';
import { ArrowLeft } from 'lucide-react';

export default function GuestLayout({ children, title, description }) {
    const handleGoBack = (e) => {
        if (typeof window !== 'undefined' && window.history.length > 1) {
            e.preventDefault();
            window.history.back();
        }
    };

    return (
        <div className="min-h-dvh flex flex-col bg-white text-slate-900 font-sans pb-safe">
            <FlashMessages />

            {/* Sticky Top App Bar with Go Back */}
            <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between pt-safe">
                <Link
                    href="/"
                    onClick={handleGoBack}
                    className="inline-flex items-center gap-2 h-9 px-2 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100 active:bg-slate-100 text-sm font-semibold transition select-none"
                    aria-label="Go back"
                >
                    <ArrowLeft className="w-5 h-5" />
                    <span>Back</span>
                </Link>

                <Link href="/" className="flex items-center">
                    <img
                        src="/logo.png"
                        alt="Newbie"
                        width="120"
                        height="26"
                        fetchPriority="high"
                        className="h-6 w-auto"
                    />
                </Link>

                <div className="w-16" aria-hidden="true" />
            </header>

            {/* Full-Page Form Area (No Card) */}
            <main className="flex-1 flex flex-col justify-start sm:justify-center w-full max-w-md mx-auto px-5 sm:px-6 pt-8 pb-10">
                {(title || description) && (
                    <div className="mb-7">
                        {title && (
                            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
                                {title}
                            </h1>
                        )}
                        {description && (
                            <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                                {description}
                            </p>
                        )}
                    </div>
                )}

                {children}
            </main>
        </div>
    );
}
