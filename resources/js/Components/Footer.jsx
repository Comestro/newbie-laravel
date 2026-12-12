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
        <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-12 mb-16 md:mb-0">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                {/* Main Grid */}
                <div className="py-10 sm:py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
                    {/* Brand & Value Props */}
                    <div className="lg:col-span-4 space-y-4">
                        <Link href="/" className="inline-flex items-center bg-white px-3 py-1.5 rounded-xl shadow-xs">
                            <img src="/logo.png" alt="Newbie Service" width="148" height="32" className="h-7 w-auto" />
                        </Link>
                        <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
                            Fresh dairy &amp; B2B wholesale essentials delivered daily — serving households and retail partners in Purnea with cold-chain quality and cash-first Khata accounting.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300 text-[11px] font-semibold">
                                <Sparkles className="w-3 h-3" />
                                Fresh Daily
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-[11px] font-semibold">
                                <ShieldCheck className="w-3 h-3" />
                                Authorised Supply
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold">
                                <Truck className="w-3 h-3" />
                                Fast Dispatch
                            </span>
                        </div>
                    </div>

                    {/* Categories */}
                    <div className="lg:col-span-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-3.5 font-ui">
                            Categories
                        </h3>
                        <ul className="space-y-2 text-xs text-slate-400">
                            {topCategories.map((cat) => {
                                const slug = cat.slug || cat.name?.toLowerCase();
                                const catHref = categoryLandingMap[slug] || `/?category=${encodeURIComponent(slug)}`;
                                return (
                                    <li key={cat.id || slug}>
                                        <Link
                                            href={catHref}
                                            className="hover:text-emerald-400 transition"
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
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-3.5 font-ui">
                            Account
                        </h3>
                        <ul className="space-y-2 text-xs text-slate-400">
                            <li>
                                <Link href={ordersHref} className="hover:text-emerald-400 transition">
                                    My Orders
                                </Link>
                            </li>
                            <li>
                                <Link href={wishlistHref} className="hover:text-emerald-400 transition">
                                    Wishlist
                                </Link>
                            </li>
                            <li>
                                <Link href="/loyalty" className="hover:text-emerald-400 transition">
                                    Membership &amp; Points
                                </Link>
                            </li>
                            <li>
                                <Link href={partnerHref} className="hover:text-emerald-400 transition">
                                    Retailer Partner
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Contact Info */}
                    <div className="lg:col-span-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-3.5 font-ui">
                            Contact Us
                        </h3>
                        <ul className="space-y-2.5 text-xs text-slate-400">
                            <li className="flex items-start gap-2">
                                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{storeAddress}</span>
                            </li>
                            <li className="flex items-center gap-2">
                                <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="hover:text-emerald-400 transition">
                                    {storePhone}
                                </a>
                            </li>
                            <li className="flex items-center gap-2">
                                <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <a href={`mailto:${storeEmail}`} className="hover:text-emerald-400 transition">
                                    {storeEmail}
                                </a>
                            </li>
                            {storeGstin && (
                                <li className="flex items-center gap-2">
                                    <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                    <span>GSTIN: {storeGstin}</span>
                                </li>
                            )}
                        </ul>
                    </div>
                </div>

                {/* Bottom Bar */}
                <div className="border-t border-slate-800 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
                    <p>&copy; {new Date().getFullYear()} {storeName}. All rights reserved.</p>
                    <p>Fresh Dairy &amp; Wholesale Distribution &bull; Purnea, Bihar</p>
                </div>
            </div>
        </footer>
    );
}
