import React from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    Coins,
    LayoutDashboard,
    LogOut,
    Package,
    ShieldCheck,
    ShoppingBag,
    Tag,
    Ticket,
    UserCog,
    Users,
    Layers,
    Image as ImageIcon,
    Settings,
    Zap,
} from 'lucide-react';

export default function AdminSidebar({ onNavigate = null }) {
    const { url, props } = usePage();
    const user = props.auth?.user;
    const storeName = props.businessConfig?.store_name || 'Newbie Service';
    const isSuperAdmin = Boolean(user?.is_admin);
    const permissions = Array.isArray(user?.staff_permissions) ? user.staff_permissions : [];

    const primaryLinks = [
        { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard, module: 'dashboard' },
        { label: 'Orders', href: '/admin/orders', icon: ShoppingBag, module: 'orders' },
        { label: 'Retailers & Ledger', href: '/admin/retailers', icon: BookOpen, module: 'retailers' },
        { label: 'Products & Coins', href: '/admin/products', icon: Coins, module: 'products' },
    ];

    const secondaryLinks = [
        { label: 'KYC Queue', href: '/admin/review-retailer', icon: ShieldCheck, module: 'retailers' },
        { label: 'Quick Bill', href: '/admin/orders/create', icon: Zap, module: 'orders' },
        { label: 'Categories', href: '/admin/categories', icon: Layers, module: 'categories' },
        { label: 'Customers', href: '/admin/customers', icon: Users, module: 'customers' },
        { label: 'Coupons', href: '/admin/coupons', icon: Ticket, module: 'coupons' },
        { label: 'Offers', href: '/admin/offers', icon: Tag, module: 'offers' },
        { label: 'Banners', href: '/admin/banners', icon: ImageIcon, module: 'banners' },
        { label: 'Staff', href: '/admin/staff', icon: UserCog, module: 'staff' },
        { label: 'Settings', href: '/admin/settings', icon: Settings, module: 'settings' },
    ];

    const canSee = (item) =>
        item.module === 'staff' ? isSuperAdmin : isSuperAdmin || permissions.includes(item.module);

    const visiblePrimary = primaryLinks.filter(canSee);
    const visibleSecondary = secondaryLinks.filter(canSee);

    const isActive = (path) => {
        if (path === '/admin/dashboard') return url === '/admin/dashboard';
        if (path === '/admin/orders') {
            return url === '/admin/orders' || (url.startsWith('/admin/orders') && !url.startsWith('/admin/orders/create'));
        }
        return url.startsWith(path);
    };

    const handleLogout = (e) => {
        e.preventDefault();
        router.post('/logout');
    };

    const renderLink = (link) => {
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
    };

    return (
        <aside className="w-64 bg-slate-900 text-slate-100 border-r border-slate-800 flex flex-col shrink-0 h-full">
            <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 shrink-0">
                <Link href="/admin/dashboard" className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center bg-white px-2 py-1 rounded-lg shrink-0">
                        <img src="/logo.png" width="120" height="26" className="h-5 w-auto" alt={storeName} />
                    </span>
                    <div className="min-w-0">
                        <span className="block text-xs font-bold text-white truncate">{storeName}</span>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                            {isSuperAdmin ? 'Admin Console' : 'Staff Console'}
                        </span>
                    </div>
                </Link>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                <div className="space-y-1">
                    <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        B2B Operations
                    </p>
                    <div className="space-y-1">{visiblePrimary.map(renderLink)}</div>
                </div>

                {visibleSecondary.length > 0 && (
                    <div className="space-y-1">
                        <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Catalog & Store
                        </p>
                        <div className="space-y-0.5">{visibleSecondary.map(renderLink)}</div>
                    </div>
                )}
            </nav>

            <div className="border-t border-slate-800 p-3 space-y-1 shrink-0">
                <Link
                    href="/"
                    className="min-h-[40px] flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 transition"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Storefront</span>
                </Link>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full min-h-[40px] flex items-center gap-2.5 px-3 rounded-xl text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition text-xs font-semibold cursor-pointer"
                >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
}
