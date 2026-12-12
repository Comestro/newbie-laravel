import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import ShopLayout from './ShopLayout';
import { Coins, Heart, MapPin, ShieldCheck, ShoppingBag, User } from 'lucide-react';

export default function CustomerLayout({ children, title, subtitle, action }) {
    const { url, props } = usePage();
    const user = props?.auth?.user;

    const navItems = [
        { label: 'Orders', href: '/my-orders', icon: ShoppingBag },
        { label: 'Loyalty & Plan', href: '/loyalty', icon: Coins },
        { label: 'Wishlist', href: '/wishlist', icon: Heart },
        { label: 'Addresses', href: '/my-addresses', icon: MapPin },
        { label: 'Profile', href: '/profile', icon: User },
        ...(!user?.is_retailer ? [{ label: 'Retailer Apply', href: '/apply-to-retailer', icon: ShieldCheck }] : []),
    ];

    return (
        <ShopLayout>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                {user && (
                    <div className="mb-6 flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const active = url.startsWith(item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition shrink-0 ${
                                        active
                                            ? 'bg-[#14532D] border-[#14532D] text-white shadow-2xs'
                                            : 'bg-[#FFFDF9] border-[#E6DFD3] text-stone-600 hover:text-[#14532D] hover:border-[#14532D]/40'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{item.label}</span>
                                </Link>
                            );
                        })}
                    </div>
                )}

                {title && (
                    <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#E6DFD3]">
                        <div>
                            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900">{title}</h1>
                            {subtitle && <p className="text-xs text-stone-500 mt-1">{subtitle}</p>}
                        </div>
                        {action && <div>{action}</div>}
                    </div>
                )}
                {children}
            </div>
        </ShopLayout>
    );
}
