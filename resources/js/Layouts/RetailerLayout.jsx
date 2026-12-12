import React, { useState } from 'react';
import { usePage } from '@inertiajs/react';
import RetailerSidebar from '../Components/RetailerSidebar';
import FlashMessages from '../Components/FlashMessages';
import NotificationBell from '../Components/NotificationBell';
import { Menu, X } from 'lucide-react';

export default function RetailerLayout({ children, title = null, subtitle = null, action = null, headerActions = null }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const { businessConfig } = usePage().props;
    const storeName = businessConfig?.store_name || 'Newbie Service';

    return (
        <div className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-slate-50 text-slate-900 font-sans">
            <FlashMessages />

            {/* Desktop Fixed Sidebar */}
            <div className="hidden lg:block h-full shrink-0">
                <RetailerSidebar />
            </div>

            {/* Mobile Slide-Over Sidebar */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
                        onClick={() => setMobileOpen(false)}
                    />
                    <div className="relative z-10 h-full flex">
                        <RetailerSidebar onNavigate={() => setMobileOpen(false)} />
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="absolute top-3 right-3 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                            aria-label="Close menu"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            )}

            <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
                {title ? (
                    <header className="shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <button
                                    type="button"
                                    onClick={() => setMobileOpen(true)}
                                    className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 shrink-0"
                                    aria-label="Open menu"
                                >
                                    <Menu className="w-5 h-5" />
                                </button>
                                <div className="min-w-0">
                                    <h1 className="text-lg font-bold text-slate-900 truncate font-sans">{title}</h1>
                                    {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                {action || headerActions}
                                <NotificationBell />
                            </div>
                        </div>
                    </header>
                ) : (
                    <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                            aria-label="Open menu"
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        <span className="text-sm font-bold text-slate-900">{storeName}</span>
                        <NotificationBell />
                    </div>
                )}

                <main className="flex-1 lg:overflow-y-auto">{children}</main>
            </div>
        </div>
    );
}
