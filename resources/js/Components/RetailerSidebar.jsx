import React from 'react';
import {
    LayoutDashboard,
    Zap,
    ShoppingBag,
    ShieldCheck,
    MapPin,
    Heart,
    Crown,
    User,
    Wallet,
} from 'lucide-react';
import PanelSidebar from './Portal/PanelSidebar';

export default function RetailerSidebar() {
    const links = [
        { label: 'Dashboard', href: '/retailer/dashboard', icon: LayoutDashboard },
        { label: 'Quick Order', href: '/retailer/quick-order', icon: Zap },
        { label: 'Orders', href: '/retailer/orders', icon: ShoppingBag },
        { label: 'My Khata', href: '/my-khata', icon: Wallet },
        { label: 'KYC & Shop', href: '/retailer/kyc', icon: ShieldCheck },
        { label: 'Membership', href: '/loyalty', icon: Crown },
        { label: 'Addresses', href: '/retailer/addresses', icon: MapPin },
        { label: 'Wishlist', href: '/retailer/wishlist', icon: Heart },
        { label: 'Profile', href: '/retailer/profile', icon: User },
    ];

    return (
        <PanelSidebar
            brandHref="/retailer/dashboard"
            badge="Retailer"
            badgeClassName="text-emerald-600"
            badgeBelow={true}
            rootPath="/retailer/dashboard"
            links={links}
            accent="emerald"
        />
    );
}

