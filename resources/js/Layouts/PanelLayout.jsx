import React, { useState } from 'react';
import { CartProvider } from '../Context/CartContext';
import FlashMessages from '../Components/FlashMessages';
import CartDrawer from '../Components/CartDrawer';
import BottomCartButton from '../Components/BottomCartButton';
import MobileBottomNav from '../Components/MobileBottomNav';
import { Menu, X } from 'lucide-react';

export default function PanelLayout({ children, sidebar, title, subtitle, action, headerRight = null, showCart = false }) {
    const [mobileOpen, setMobileOpen] = useState(false);

    const content = (
        <div className="h-dvh overflow-hidden flex bg-[#f7f6f9] text-slate-900 font-sans">
            <FlashMessages />
            {showCart && <CartDrawer />}
            {showCart && <BottomCartButton />}

            {/* Desktop Fixed Sidebar */}
            <div className="hidden lg:block h-full shrink-0">
                {sidebar}
            </div>

            {/* Mobile Slide-Over Sidebar */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-slate-900/40"
                        onClick={() => setMobileOpen(false)}
                    />
                    <div className="relative z-10 h-full flex">
                        {sidebar}
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="absolute top-3.5 right-3 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            aria-label="Close menu"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
                {title && (
                    <header className="shrink-0 bg-white border-b border-slate-200 px-3.5 sm:px-8 py-3 sm:py-4">
                        <div className="flex items-start sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                    type="button"
                                    onClick={() => setMobileOpen(true)}
                                    className="lg:hidden p-2 -ml-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0 cursor-pointer"
                                    aria-label="Open menu"
                                >
                                    <Menu className="w-5 h-5" />
                                </button>
                                <div className="min-w-0">
                                    <h1 className="text-base sm:text-xl font-bold tracking-tight text-slate-900 truncate">{title}</h1>
                                    {subtitle && <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 line-clamp-1 sm:line-clamp-2">{subtitle}</p>}
                                </div>
                            </div>
                            {(action || headerRight) && (
                                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                    {action}
                                    {headerRight}
                                </div>
                            )}
                        </div>
                    </header>
                )}
                <main className={`flex-1 overflow-y-auto p-3.5 sm:p-8 ${showCart ? 'pb-24 md:pb-8' : ''}`}>
                    {children}
                </main>
            </div>
            {showCart && <MobileBottomNav />}
        </div>
    );

    if (showCart) {
        return <CartProvider>{content}</CartProvider>;
    }

    return content;
}

