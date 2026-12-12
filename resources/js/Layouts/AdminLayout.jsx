import React, { createContext, useContext, useState } from 'react';
import AdminSidebar from '../Components/AdminSidebar';
import NotificationBell from '../Components/NotificationBell';
import FlashMessages from '../Components/FlashMessages';
import RecordCashPaymentModal from '../Components/Admin/RecordCashPaymentModal';
import { Banknote, Menu, X } from 'lucide-react';

const AdminQuickPayContext = createContext({
    openPaymentModal: () => {},
});

export function useRecordPaymentModal() {
    return useContext(AdminQuickPayContext);
}

export default function AdminLayout({ children, title, subtitle, action = null, showGlobalPayButton = true }) {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [paymentModal, setPaymentModal] = useState({
        isOpen: false,
        retailerId: '',
    });

    const openPaymentModal = (retailerId = '') => {
        setPaymentModal({
            isOpen: true,
            retailerId: retailerId ? String(retailerId) : '',
        });
    };

    const closePaymentModal = () => {
        setPaymentModal({ isOpen: false, retailerId: '' });
    };

    return (
        <AdminQuickPayContext.Provider value={{ openPaymentModal }}>
            <div className="h-screen overflow-hidden flex bg-slate-50 text-slate-900 font-sans">
                <FlashMessages />
                <RecordCashPaymentModal
                    isOpen={paymentModal.isOpen}
                    onClose={closePaymentModal}
                    initialRetailerId={paymentModal.retailerId}
                />

                {/* Desktop Fixed Sidebar */}
                <div className="hidden lg:block h-full shrink-0">
                    <AdminSidebar />
                </div>

                {/* Mobile Slide-Over Sidebar */}
                {mobileOpen && (
                    <div className="fixed inset-0 z-50 lg:hidden flex">
                        <div
                            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
                            onClick={() => setMobileOpen(false)}
                        />
                        <div className="relative z-10 h-full flex">
                            <AdminSidebar onNavigate={() => setMobileOpen(false)} />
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

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
                    <header className="shrink-0 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 sm:py-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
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
                                    {title && (
                                        <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate font-sans">
                                            {title}
                                        </h1>
                                    )}
                                    {subtitle && (
                                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{subtitle}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                                {showGlobalPayButton && (
                                    <button
                                        type="button"
                                        onClick={() => openPaymentModal('')}
                                        className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer whitespace-nowrap"
                                    >
                                        <Banknote className="w-4 h-4 text-emerald-400" />
                                        <span>+ Record Cash Payment</span>
                                    </button>
                                )}
                                {action}
                                <NotificationBell />
                            </div>
                        </div>
                    </header>

                    <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>
                </div>
            </div>
        </AdminQuickPayContext.Provider>
    );
}
