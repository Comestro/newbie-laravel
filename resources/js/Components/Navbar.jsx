import React, { useEffect, useRef, useState } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import SearchBar from './SearchBar';
import NotificationBell from './NotificationBell';
import LoyaltyCoinPill from './LoyaltyCoinPill';
import { useWishlist } from '../Context/WishlistContext';
import { useCart } from '../Context/CartContext';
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
    ShoppingCart,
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
    const { itemCount: cartCount, openCart } = useCart();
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
                { label: 'Membership & Points', href: '/loyalty', icon: Coins, badge: `${user.loyalty_points ?? 0} pts` },
                { label: 'Wholesale Orders', href: '/retailer/orders', icon: Package },
                { label: 'Delivery Addresses', href: '/retailer/addresses', icon: MapPin },
                { label: 'KYC & Verification', href: '/retailer/kyc', icon: ShieldCheck },
                { label: 'Wishlist', href: '/retailer/wishlist', icon: Heart },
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

    const paddedCartCount = String(cartCount || 0).padStart(2, '0');

    return (
        <nav className="bg-white sticky top-0 z-40 border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-14 sm:h-16 gap-3">
                    <div className="flex items-center shrink-0">
                        <Link href="/" className="shrink-0 flex items-center">
                            <img src="/logo.png" alt="Newbie" width="166" height="36" fetchPriority="high" className="h-6 sm:h-8 w-auto" />
                        </Link>
                    </div>

                    {/* Centered Search (desktop) */}
                    <div className="hidden md:flex flex-1 justify-center px-4 lg:px-8 min-w-0">
                        <SearchBar
                            value={searchQuery}
                            onChange={setSearchQuery}
                            onSearch={handleSearch}
                            onSubmit={() => handleSearch(searchQuery)}
                            onClear={() => handleSearch('')}
                            debounceMs={300}
                            placeholder="Search products or brands..."
                            size="md"
                            className="w-full max-w-md lg:max-w-lg"
                            inputClassName="h-9"
                        />
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {/* Loyalty Points (only when signed in) */}
                        <LoyaltyCoinPill />

                        {/* Wishlist */}
                        <Link
                            href={user?.is_retailer ? '/retailer/wishlist' : '/wishlist'}
                            className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-600 hover:text-slate-900 transition shrink-0 select-none"
                            aria-label="Wishlist"
                            title="Wishlist"
                        >
                            <Heart className="w-[18px] h-[18px]" />
                            {wishlistCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 bg-rose-600 text-white text-[10px] font-bold px-1 min-w-[18px] h-[18px] rounded-full flex items-center justify-center leading-none border border-white tabular-nums">
                                    {wishlistCount}
                                </span>
                            )}
                        </Link>

                        {/* Order Cart Button */}
                        <button
                            type="button"
                            onClick={openCart}
                            className="relative h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-brand-50 hover:bg-brand-100 active:bg-brand-100 text-brand-800 border border-brand-200 font-semibold text-xs transition cursor-pointer shrink-0 select-none"
                            aria-label="Open cart"
                            title="Cart"
                        >
                            <ShoppingBag className="w-[17px] h-[17px] text-brand-700 shrink-0" />
                            <span>Cart</span>
                            {cartCount > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 bg-brand-700 text-white text-[10px] font-bold px-1 min-w-[18px] h-[18px] rounded-full flex items-center justify-center leading-none border border-white tabular-nums">
                                    {cartCount}
                                </span>
                            )}
                        </button>

                        {/* Notifications (authenticated users) */}
                        {user && <NotificationBell compact />}

                        {/* Auth / Profile Dropdown */}
                        {user ? (
                            <div className="relative" ref={menuRef}>
                                <button
                                    type="button"
                                    onClick={() => setMenuOpen((prev) => !prev)}
                                    className="h-9 inline-flex items-center gap-1.5 pl-1 pr-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 transition cursor-pointer shrink-0 select-none"
                                    aria-label="Account menu"
                                >
                                    {user.profile_pic ? (
                                        <img
                                            src={user.profile_pic.startsWith('http') || user.profile_pic.startsWith('/') ? user.profile_pic : `/storage/${user.profile_pic}`}
                                            alt={user.name}
                                            className="w-7 h-7 rounded-md object-cover"
                                        />
                                    ) : (
                                        <div className="w-7 h-7 rounded-md bg-brand-700 text-white flex items-center justify-center text-xs font-bold">
                                            {user.name?.charAt(0)?.toUpperCase() || <User className="w-3.5 h-3.5" />}
                                        </div>
                                    )}
                                    <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {menuOpen && (
                                    <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl border border-slate-200 py-1.5 z-50">
                                        {/* User Info Header */}
                                        <div className="px-3.5 py-2.5 border-b border-slate-100">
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
                                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 shrink-0">
                                                        {user.is_admin ? 'Admin' : 'Staff'}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                                        </div>

                                        {/* Menu Links */}
                                        <div className="py-1 px-1.5 space-y-0.5">
                                            {menuLinks.map((item) => {
                                                const Icon = item.icon;
                                                const active = url === item.href || (item.href !== '/admin/dashboard' && url.startsWith(item.href));
                                                return (
                                                    <Link
                                                        key={item.href}
                                                        href={item.href}
                                                        onClick={() => setMenuOpen(false)}
                                                        className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition ${
                                                            active
                                                                ? 'bg-brand-50 text-brand-800 font-semibold'
                                                                : 'text-slate-700 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-2.5">
                                                            <Icon className={`w-4 h-4 ${active ? 'text-brand-700' : 'text-slate-400'}`} />
                                                            <span>{item.label}</span>
                                                        </span>
                                                        {item.badge && (
                                                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                    </Link>
                                                );
                                            })}
                                        </div>

                                        {/* Logout */}
                                        <div className="pt-1 px-1.5 border-t border-slate-100">
                                            <button
                                                type="button"
                                                onClick={handleLogout}
                                                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition cursor-pointer"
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
                                className="hidden sm:inline-flex items-center justify-center h-9 px-4 rounded-lg bg-brand-700 hover:bg-brand-800 active:bg-brand-800 text-white text-xs font-semibold transition shrink-0 select-none"
                            >
                                Seller Login
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            {/* Mobile Search Row */}
            <div className="md:hidden px-3.5 pb-2.5">
                <SearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onSearch={handleSearch}
                    onSubmit={() => handleSearch(searchQuery)}
                    onClear={() => handleSearch('')}
                    debounceMs={300}
                    placeholder="Search products or brands..."
                    size="md"
                    className="w-full"
                    inputClassName="bg-slate-50 border-slate-200 focus:bg-white py-2 text-sm rounded-lg"
                />
            </div>
        </nav>
    );
}
