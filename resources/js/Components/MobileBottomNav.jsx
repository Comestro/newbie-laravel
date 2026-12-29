import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Coins, Home, Package, User, Zap } from 'lucide-react';

export default function MobileBottomNav() {
    const { url, props } = usePage();
    const { auth } = props;

    const isCurrent = (path) => (path === '/' ? url === '/' : url.startsWith(path));
    const ordersHref = auth?.user
        ? route(auth.user.is_retailer ? 'retailer.orders' : 'myorders')
        : route('login');
    const isOrdersActive = isCurrent('/my-orders') || isCurrent('/retailer/orders');

    const isRetailer = Boolean(auth?.user?.is_retailer);
    const shortcutHref = isRetailer
        ? '/retailer/quick-order'
        : (auth?.user ? '/loyalty' : '/login');
    const isShortcutActive = isRetailer
        ? isCurrent('/retailer/quick-order')
        : isCurrent('/loyalty');

    const profileHref = auth?.user
        ? (auth.user.is_retailer ? '/retailer/profile' : '/profile')
        : '/login';
    const isProfileActive = isCurrent('/profile') || isCurrent('/retailer/profile');

    const navItems = [
        { label: 'Home', href: '/', icon: Home, active: isCurrent('/') },
        { label: isRetailer ? 'Quick Order' : 'Loyalty', href: shortcutHref, icon: isRetailer ? Zap : Coins, active: isShortcutActive },
        { label: 'Orders', href: ordersHref, icon: Package, active: isOrdersActive },
        { label: 'Account', href: profileHref, icon: User, active: isProfileActive },
    ];

    return (
        <nav
            aria-label="Mobile navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 pb-safe z-50 select-none"
        >
            <div className="grid grid-cols-4 h-16 px-1">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.label}
                            href={item.href}
                            className={`flex flex-col items-center justify-center gap-0.5 active:bg-slate-50 transition-colors ${
                                item.active ? 'text-brand-800' : 'text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            <span
                                className={`flex items-center justify-center w-14 h-7 rounded-full transition-colors ${
                                    item.active ? 'bg-brand-100 text-brand-700' : 'bg-transparent'
                                }`}
                            >
                                <Icon className={`w-5 h-5 ${item.active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                            </span>
                            <span className={`text-[11px] leading-none ${item.active ? 'font-bold' : 'font-medium'}`}>
                                {item.label}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
