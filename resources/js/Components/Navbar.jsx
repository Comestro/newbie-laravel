import React, { useEffect, useRef, useState } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import SearchBar from './SearchBar';
import NotificationBell from './NotificationBell';
import LoyaltyCoinPill from './LoyaltyCoinPill';
import { useWishlist } from '../Context/WishlistContext';
import {
    ChevronDown,
    Coins,
    Heart,
    LayoutDashboard,
    Layers,
    LogOut,
    MapPin,
    Package,
    ShieldCheck,
    ShoppingBag,
    User,
    Users,
} from 'lucide-react';

export default function Navbar() {
    const { auth } = usePage().props;
    const { url } = usePage();
    const getUrlSearch = (pageUrl) => {
        const queryIndex = (pageUrl || '').indexOf('?');
        if (queryIndex === -1) return '';
        return new URLSearchParams(pageUrl.slice(queryIndex + 1)).get('search') || '';
    };

    const [searchQuery, setSearchQuery] = useState(() => getUrlSearch(url));
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    const { wishlistCount } = useWishlist();
    const user = auth?.user;

    useEffect(() => {
        setMenuOpen(false);
        setSearchQuery(getUrlSearch(url));
    }, [url]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSearch = (queryValue) => {
        const q = (queryValue ?? searchQuery).trim();
        const currentParams = new URLSearchParams(url.split('?')[1] || '');
        const cat = currentParams.get('category');

        if (q) {
            const query = { search: q };
            if (cat && (url === '/' || url.startsWith('/?'))) {
                query.category = cat;
            }
            router.get('/', query, { preserveState: true, replace: true });
        } else if (url === '/' || url.startsWith('/?')) {
            router.get('/', cat ? { category: cat } : {}, { preserveState: true, replace: true });
        }
    };

    const handleLogout = () => {
        setMenuOpen(false);
        router.post('/logout');
    };

    const getMenuLinks = () => {
        if (!user) return [];

        if (user.can_access_admin) {
            const permissions = Array.isArray(user.staff_permissions) ? user.staff_permissions : [];
            const adminLinks = [
                { label: 'Admin Dashboard', href: '/admin/dashboard', icon: LayoutDashboard, module: 'dashboard' },
                { label: 'Orders', href: '/admin/orders', icon: ShoppingBag, module: 'orders' },
                { label: 'Products', href: '/admin/products', icon: Package, module: 'products' },
                { label: 'Categories', href: '/admin/categories', icon: Layers, module: 'categories' },
                { label: 'Customers', href: '/admin/customers', icon: Users, module: 'customers' },
                { label: 'Retailer KYC', href: '/admin/review-retailer', icon: ShieldCheck, module: 'retailers' },
            ];
            return adminLinks.filter((item) => user.is_admin || permissions.includes(item.module));
        }

        if (user.is_retailer) {
            return [
                { label: 'Quick Order Pad', href: '/retailer/dashboard', icon: Package },
                { label: 'Delivery Addresses', href: '/retailer/addresses', icon: MapPin },
                { label: 'KYC & Verification', href: '/retailer/kyc', icon: ShieldCheck },
                { label: 'Profile Settings', href: '/retailer/profile', icon: User },
            ];
        }

        return [
            { label: 'Membership & Points', href: '/loyalty', icon: Coins, badge: `${user.loyalty_points ?? 0} pts` },
            { label: 'My Orders', href: '/my-orders', icon: ShoppingBag },
            { label: 'Wishlist', href: '/wishlist', icon: Heart },
            { label: 'Saved Addresses', href: '/my-addresses', icon: MapPin },
            { label: 'Apply for Retailer', href: '/apply-to-retailer', icon: ShieldCheck },
            { label: 'Profile Settings', href: '/profile', icon: User },
        ];
    };

    const menuLinks = getMenuLinks();

    return (
        <nav className="bg-white/95 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200">
            {/* Top Subtle Announcement Bar */}
            <div className="hidden sm:block bg-slate-900 text-slate-200 text-[11px] font-medium">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-7 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span>Newbie Service &bull; Daily Fresh Dairy &amp; Wholesale Distribution, Purnea</span>
                    </span>
                    <span className="text-emerald-300 font-semibold">
                        Cash-first Khata ledger &amp; doorstep delivery
                    </span>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-14 sm:h-16 gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="shrink-0 flex items-center">
                            <Link href="/" className="flex items-center gap-2.5 group">
                                <img src="/logo.png" alt="Newbie Service" width="166" height="36" fetchPriority="high" className="h-6 sm:h-8 w-auto transition-transform duration-200 group-hover:scale-[1.02]" />
                            </Link>
                        </div>
                    </div>

                    <div className="flex items-center space-x-1.5 sm:space-x-3 shrink-0">
                        {/* Search */}
                        <SearchBar
                            value={searchQuery}
                            onChange={setSearchQuery}
                            onSearch={handleSearch}
                            onSubmit={() => handleSearch(searchQuery)}
                            onClear={() => handleSearch('')}
                            debounceMs={300}
                            placeholder="Search milk, paneer, water, SKU..."
                            size="md"
                            className="hidden md:block w-72 lg:w-84"
                        />

                        {/* Loyalty Coins */}
                        <LoyaltyCoinPill />

                        {/* Wishlist */}
                        <Link
                            href={user?.is_retailer ? '/retailer/wishlist' : '/wishlist'}
                            className="relative p-2 text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded-xl transition"
                            aria-label="Wishlist"
                        >
                            <Heart className="w-5 h-5" />
                            {wishlistCount > 0 && (
                                <span className="absolute top-1 right-1 bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-4 text-center leading-none">
                                    {wishlistCount}
                                </span>
                            )}
                        </Link>

                        {/* Notifications (authenticated users) */}
                        {user && <NotificationBell compact />}

                        {/* Auth / Profile Dropdown */}
                        {user ? (
                            <div className="relative" ref={menuRef}>
                                <button
                                    type="button"
                                    onClick={() => setMenuOpen((prev) => !prev)}
                                    className="flex items-center gap-1.5 p-1 pr-2.5 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 transition cursor-pointer"
                                    aria-label="Account menu"
                                >
                                    {user.profile_pic ? (
                                        <img
                                            src={user.profile_pic.startsWith('http') || user.profile_pic.startsWith('/') ? user.profile_pic : `/storage/${user.profile_pic}`}
                                            alt={user.name}
                                            className="w-7 h-7 rounded-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold">
                                            {user.name?.charAt(0)?.toUpperCase() || <User className="w-3.5 h-3.5" />}
                                        </div>
                                    )}
                                    <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {menuOpen && (
                                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50">
                                        {/* User Info Header */}
                                        <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/80">
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                                                {user.is_retailer && (
                                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                                        user.is_kyc_approved
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                    }`}>
                                                        {user.is_kyc_approved ? 'Verified' : 'KYC Req.'}
                                                    </span>
                                                )}
                                                {user.can_access_admin && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-white shrink-0">
                                                        {user.is_admin ? 'Admin' : 'Staff'}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                                        </div>

                                        {/* Menu Links */}
                                        <div className="py-1.5 px-1.5 space-y-0.5">
                                            {menuLinks.map((item) => {
                                                const Icon = item.icon;
                                                const active = url === item.href || (item.href !== '/admin/dashboard' && url.startsWith(item.href));
                                                return (
                                                    <Link
                                                        key={item.href}
                                                        href={item.href}
                                                        onClick={() => setMenuOpen(false)}
                                                        className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                                                            active
                                                                ? 'bg-slate-900 text-white'
                                                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-2.5">
                                                            <Icon className={`w-4 h-4 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                                                            <span>{item.label}</span>
                                                        </span>
                                                        {item.badge && (
                                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                    </Link>
                                                );
                                            })}
                                        </div>

                                        {/* Logout */}
                                        <div className="pt-1.5 px-1.5 border-t border-slate-100">
                                            <button
                                                type="button"
                                                onClick={handleLogout}
                                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                            >
                                                <LogOut className="w-4 h-4" />
                                                <span>Logout</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <Link
                                href="/login"
                                className="hidden sm:inline-flex items-center px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-2xs"
                            >
                                Log in
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            {/* Mobile Search Row */}
            <div className="md:hidden px-3 pb-3">
                <SearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onSearch={handleSearch}
                    onSubmit={() => handleSearch(searchQuery)}
                    onClear={() => handleSearch('')}
                    debounceMs={300}
                    placeholder="Search milk, paneer, water, SKU..."
                    size="md"
                    className="w-full"
                    inputClassName="bg-slate-50 focus:bg-white py-2.5 text-sm rounded-xl"
                />
            </div>
        </nav>
    );
}
