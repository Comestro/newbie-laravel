import React from 'react';
import { usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Package,
    Layers,
    ShoppingBag,
    Users,
    ShieldCheck,
    Settings,
    Ticket,
    Tag,
    Image as ImageIcon,
    UserCog,
    Zap,
    Award,
    Wallet,
} from 'lucide-react';
import PanelSidebar from './Portal/PanelSidebar';

export default function AdminSidebar() {
    const { auth } = usePage().props;
    const user = auth?.user;
    const isSuperAdmin = Boolean(user?.is_admin);
    const permissions = Array.isArray(user?.staff_permissions) ? user.staff_permissions : [];

    const allLinks = [
        { label: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard, module: 'dashboard' },
        { label: 'Banners', href: '/admin/banners', icon: ImageIcon, module: 'banners' },
        { label: 'Categories', href: '/admin/categories', icon: Layers, module: 'categories' },
        { label: 'Products', href: '/admin/products', icon: Package, module: 'products' },
        { label: 'Quick Order', href: '/admin/orders/create', icon: Zap, module: 'orders' },
        { label: 'Orders', href: '/admin/orders', icon: ShoppingBag, module: 'orders' },
        { label: 'Accounts & Finance', href: '/admin/finance', icon: Wallet, module: 'accounts' },
        { label: 'Customers', href: '/admin/customers', icon: Users, module: 'customers' },
        { label: 'Shopping Levels', href: '/admin/customer-loyalty', icon: Award, module: 'customers' },
        { label: 'Retailer', href: '/admin/review-retailer', icon: ShieldCheck, module: 'retailers' },
        { label: 'Coupons', href: '/admin/coupons', icon: Ticket, module: 'coupons' },
        { label: 'Offers', href: '/admin/offers', icon: Tag, module: 'offers' },
        { label: 'Staff', href: '/admin/staff', icon: UserCog, module: 'staff' },
        { label: 'Setting', href: '/admin/settings', icon: Settings, module: 'settings' },
    ];

    const links = allLinks.filter((item) => (
        item.module === 'staff'
            ? isSuperAdmin
            : (isSuperAdmin || permissions.includes(item.module))
    ));

    return (
        <PanelSidebar
            brandHref={user?.admin_home_url || '/admin/dashboard'}
            badge={isSuperAdmin ? 'Admin' : 'Staff'}
            rootPath="/admin/dashboard"
            links={links}
            accent="purple"
        />
    );
}
