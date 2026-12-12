import React from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    BookOpen,
    Coins,
    LogOut,
    MapPin,
    ShieldCheck,
    ShoppingBag,
    User,
    Zap,
} from 'lucide-react';

export default function RetailerSidebar({ onNavigate = null }) {
    const { url, props } = usePage();
    const storeName = props.businessConfig?.store_name || 'Newbie Service';

    const links = [
        { label: 'Quick Order Pad', href: '/retailer/dashboard', icon: Zap },
        { label: 'My Orders', href: '/retailer/dashboard#orders', icon: ShoppingBag },
        { label: 'Khata Passbook', href: '/retailer/dashboard#passbook', icon: BookOpen },
        { label: 'My Coins', href: '/retailer/dashboard#coins', icon: Coins },
        { label: 'KYC & Shop', href: '/retailer/kyc', icon: ShieldCheck },
        { label: 'Addresses', href: '/retailer/addresses', icon: MapPin },
        { label: 'Profile', href: '/retailer/profile', icon: User },
    ];

    const isActive = (href) => {
        if (href === '/retailer/dashboard') return url === '/retailer/dashboard';
        if (href.includes('#')) return false;
        return url.startsWith(href);
    };

    const handleLogout = (e) => {
        e.preventDefault();
        router.post('/logout');
    };

    return (
        <aside className="w-64 bg-slate-900 text-slate-100 border-r border-slate-800 flex flex-col shrink-0 h-full">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 shrink-0">
                <Link href="/retailer/dashboard" className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center bg-white px-2 py-1 rounded-lg shrink-0">
                        <img src="/logo.png" width="120" height="26" className="h-5 w-auto" alt={storeName} />
                    </span>
                    <div className="min-w-0">
                        <span className="block text-xs font-bold text-white truncate">{storeName}</span>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                            Retailer Portal
                        </span>
                    </div>
                </Link>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {links.map((link) => {
                    const Icon = link.icon;
                    const active = isActive(link.href);
                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => onNavigate && onNavigate()}
                            className={`min-h-[44px] flex items-center gap-3 px-3.5 rounded-xl text-sm font-semibold transition ${
                                active
                                    ? 'bg-slate-800 text-white border border-slate-700 shadow-xs'
                                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60 border border-transparent'
                            }`}
                        >
                            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                            <span className="truncate">{link.label}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="border-t border-slate-800 p-3 shrink-0">
                <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-xl text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition text-xs font-semibold cursor-pointer"
                >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
}
