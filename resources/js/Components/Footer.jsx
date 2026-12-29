import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { FileText, Mail, MapPin, Phone, ShieldCheck, Sparkles, Truck } from 'lucide-react';

export default function Footer() {
    const { auth, categories = [], businessConfig = {} } = usePage().props;
    const user = auth?.user;
    const categoryLandingMap = {
        dairy: '/dairy-products-in-purnea',
        milk: '/milk-in-purnea',
        'curd-dahi': '/dahi-curd-in-purnea',
        'lassi-and-beverages': '/lassi-in-purnea',
        paneer: '/paneer-in-purnea',
        water: '/packaged-drinking-water-in-purnea',
    };
    const topCategories = Array.isArray(categories) ? categories.slice(0, 6) : [];

    const storeName = businessConfig?.store_name || 'Newbie Service';
    const storeAddress = businessConfig?.store_address || 'Sipahi Tola, Madhubani Road, Purnea';
    const storePhone = businessConfig?.store_phone || '+91 99733 86688';
    const storeEmail = businessConfig?.store_email || 'newbie.purnea@gmail.com';
    const storeGstin = businessConfig?.store_gstin || '';

    const ordersHref = user
        ? (user.is_retailer ? '/retailer/orders' : '/my-orders')
        : '/login';
    const wishlistHref = user
        ? (user.is_retailer ? '/retailer/wishlist' : '/wishlist')
        : '/wishlist';
    const partnerHref = user
        ? (user.is_retailer ? '/retailer/kyc' : '/apply-to-retailer')
        : '/register';

    return (
        <footer className="bg-white border-t border-slate-200 mt-6 md:mt-10 pb-[calc(8.75rem+env(safe-area-inset-bottom,0px))] md:pb-0">
            {/* Mobile / Webapp Minimal Footer */}
            <div className="md:hidden px-4 py-6 text-center space-y-2">
                <Link href="/" className="inline-block">
                    <img
                        src="/logo.png"
                        alt={storeName}
                        width="118"
                        height="26"
                        className="h-6 w-auto mx-auto grayscale opacity-60"
                    />
                </Link>
                <p className="text-[11px] text-slate-400">
                    &copy; {new Date().getFullYear()} {storeName}
                </p>
                <div className="flex items-center justify-center gap-3 text-[11px] text-slate-400">
                    <Link href="/privacy-policy" className="hover:text-brand-700 transition">
                        Privacy Policy
                    </Link>
                    <span>•</span>
                    <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="hover:text-brand-700 transition">
                        {storePhone}
                    </a>
                </div>
            </div>

            {/* Desktop Full Website Footer */}
            <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Main Grid */}
                <div className="py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
                    {/* Brand & Value Props */}
                    <div className="lg:col-span-4 space-y-3.5">
                        <Link href="/" className="inline-block">
                            <img
                                src="/logo.png"
                                alt={storeName}
                                width="148"
                                height="32"
                                className="h-8 w-auto grayscale opacity-75 hover:opacity-100 transition"
                            />
                        </Link>
                        <p className="text-xs text-slate-500 leading-relaxed max-w-sm">
                            B2B wholesale distribution for dairy and everyday products — enabling registered retailers and sellers to order stock directly at trade rates.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-brand-200 bg-brand-50 text-brand-800 text-[11px] font-semibold">
                                <Sparkles className="w-3 h-3" />
                                Wholesale Rates
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold">
                                <ShieldCheck className="w-3 h-3" />
                                Authorised Supply
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-semibold">
                                <Truck className="w-3 h-3" />
                                Scheduled Dispatch
                            </span>
                        </div>
                    </div>

                    {/* Categories */}
                    <div className="lg:col-span-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                            Categories
                        </h3>
                        <ul className="space-y-2 text-xs text-slate-500">
                            {topCategories.map((cat) => {
                                const slug = cat.slug || cat.name?.toLowerCase();
                                const catHref = categoryLandingMap[slug] || `/?category=${encodeURIComponent(slug)}`;
                                return (
                                    <li key={cat.id || slug}>
                                        <Link
                                            href={catHref}
                                            className="hover:text-brand-700 transition"
                                        >
                                            {cat.name}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    {/* Quick Links */}
                    <div className="lg:col-span-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                            Account
                        </h3>
                        <ul className="space-y-2 text-xs text-slate-500">
                            <li>
                                <Link href={ordersHref} className="hover:text-brand-700 transition">
                                    My Orders
                                </Link>
                            </li>
                            <li>
                                <Link href={wishlistHref} className="hover:text-brand-700 transition">
                                    Wishlist
                                </Link>
                            </li>
                            <li>
                                <Link href="/loyalty" className="hover:text-brand-700 transition">
                                    Membership & Points
                                </Link>
                            </li>
                            <li>
                                <Link href={partnerHref} className="hover:text-brand-700 transition">
                                    Retailer Partner
                                </Link>
                            </li>
                            <li>
                                <Link href="/privacy-policy" className="hover:text-brand-700 transition">
                                    Privacy Policy
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Contact Info */}
                    <div className="lg:col-span-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                            Contact Us
                        </h3>
                        <ul className="space-y-2.5 text-xs text-slate-500">
                            <li className="flex items-start gap-2">
                                <MapPin className="w-3.5 h-3.5 text-brand-700 shrink-0 mt-0.5" />
                                <span>{storeAddress}</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <Phone className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                                <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="hover:text-brand-700 transition">
                                    {storePhone}
                                </a>
                            </li>
                            <li className="flex items-center gap-2">
                                <Mail className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                                <a href={`mailto:${storeEmail}`} className="hover:text-brand-700 transition">
                                    {storeEmail}
                                </a>
                            </li>
                            {storeGstin && (
                                <li className="flex items-center gap-2">
                                    <FileText className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                                    <span>GSTIN: {storeGstin}</span>
                                </li>
                            )}
                        </ul>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="border-t border-slate-100 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
                    <p>&copy; {new Date().getFullYear()} {storeName}. All rights reserved.</p>
                    <div className="flex items-center gap-4">
                        <Link href="/privacy-policy" className="hover:text-brand-700 transition">
                            Privacy Policy
                        </Link>
                        <span>•</span>
                        <span>B2B Wholesale Ordering</span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
