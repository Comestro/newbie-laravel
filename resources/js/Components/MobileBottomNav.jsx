import React, { useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Coins, Home, Package, User, Zap } from 'lucide-react';

export default function MobileBottomNav() {
    const { url, props } = usePage();
    const { auth } = props;
    const [isVisible, setIsVisible] = useState(true);
    const lastScrollY = useRef(0);

    useEffect(() => {
        const handleScroll = () => {
            const currentY = window.scrollY || 0;
            if (currentY <= 20) {
                setIsVisible(true);
                lastScrollY.current = currentY;
                return;
            }

            const delta = currentY - lastScrollY.current;
            if (Math.abs(delta) < 8) return;

            setIsVisible(delta <= 0);
            lastScrollY.current = currentY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const isCurrent = (path) => (path === '/' ? url === '/' : url.startsWith(path));
    const ordersHref = auth?.user
        ? route(auth.user.is_retailer ? 'retailer.orders' : 'myorders')
        : route('login');
    const isOrdersActive = isCurrent('/my-orders') || isCurrent('/retailer/orders');

    const isRetailer = Boolean(auth?.user?.is_retailer);
    const shortcutHref = isRetailer
        ? '/retailer/dashboard'
        : (auth?.user ? '/loyalty' : '/login');
    const isShortcutActive = isRetailer
        ? isCurrent('/retailer/dashboard')
        : isCurrent('/loyalty');
    const isAccountActive = isCurrent('/profile') || isCurrent('/retailer/profile') || isCurrent('/accounts');

    return (
        <div
            className={`md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe z-50 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] transition-all duration-300 ease-in-out ${
                isVisible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
            }`}
        >
            <div className="flex justify-around items-center h-16 px-2">
                <Link
                    href="/"
                    className={`flex flex-col items-center justify-center w-full h-full rounded-xl transition ${
                        isCurrent('/') ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                    <Home className="w-5 h-5" />
                    <span className="text-[11px] mt-1">Home</span>
                </Link>

                <Link
                    href={shortcutHref}
                    className={`flex flex-col items-center justify-center w-full h-full rounded-xl transition ${
                        isShortcutActive ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                    {isRetailer ? <Zap className="w-5 h-5" /> : <Coins className="w-5 h-5" />}
                    <span className="text-[11px] mt-1">{isRetailer ? 'Quick Order' : 'Loyalty'}</span>
                </Link>

                <Link
                    href={ordersHref}
                    className={`flex flex-col items-center justify-center w-full h-full rounded-xl transition ${
                        isOrdersActive ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                    <Package className="w-5 h-5" />
                    <span className="text-[11px] mt-1">Orders</span>
                </Link>

                <Link
                    href={auth?.user ? (auth.user.is_retailer ? '/retailer/profile' : '/profile') : '/login'}
                    className={`flex flex-col items-center justify-center w-full h-full rounded-xl transition ${
                        isAccountActive ? 'text-slate-900 font-bold' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                    <User className="w-5 h-5" />
                    <span className="text-[11px] mt-1">Account</span>
                </Link>
            </div>
        </div>
    );
}
