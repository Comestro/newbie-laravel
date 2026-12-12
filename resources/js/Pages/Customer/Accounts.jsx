import React from 'react';
import { Head, Link } from '@inertiajs/react';
import CustomerLayout from '../../Layouts/CustomerLayout';
import { ShoppingBag, Heart, MapPin, ShieldCheck, User } from 'lucide-react';

export default function Accounts({ auth }) {
    const user = auth?.user || {};

    const items = [
        { label: 'My Orders', href: '/my-orders', icon: ShoppingBag, desc: 'Track, view, and re-order previous items' },
        { label: 'My Wishlist', href: '/wishlist', icon: Heart, desc: 'Saved favorite items for later' },
        { label: 'Saved Addresses', href: '/my-addresses', icon: MapPin, desc: 'Manage your delivery and home locations' },
        { label: 'Profile Settings', href: '/profile', icon: User, desc: 'Update contact info, name, and password' },
        { label: 'Apply for Retailer', href: '/apply-to-retailer', icon: ShieldCheck, desc: 'Become a wholesale B2B partner' },
    ];

    return (
        <CustomerLayout title="My Account" subtitle="Manage your Newbie account settings and shortcuts">
            <Head title="My Account - Newbie Service" />

            <div className="space-y-4 max-w-xl">
                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-[#EDF5F0] border border-[#D5E8DC] text-[#14532D] font-bold text-lg flex items-center justify-center shrink-0">
                        {user.name?.charAt(0) || 'U'}
                    </div>
                    <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-stone-900 truncate">{user.name}</h2>
                        <p className="text-xs text-stone-500 truncate">{user.email}</p>
                    </div>
                </div>

                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] divide-y divide-[#EFE9DE] shadow-xs overflow-hidden">
                    {items.map((it) => {
                        const Icon = it.icon;
                        return (
                            <Link
                                key={it.href}
                                href={it.href}
                                className="flex items-center justify-between p-4 hover:bg-[#FAF7F2] transition group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] group-hover:bg-[#EDF5F0] group-hover:border-[#D5E8DC] text-stone-500 group-hover:text-[#14532D] flex items-center justify-center transition">
                                        <Icon className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-stone-900">{it.label}</p>
                                        <p className="text-[11px] text-stone-500">{it.desc}</p>
                                    </div>
                                </div>
                                <span className="text-stone-300 group-hover:text-[#14532D] text-xs font-bold">&rarr;</span>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </CustomerLayout>
    );
}
