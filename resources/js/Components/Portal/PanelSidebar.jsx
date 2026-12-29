import React from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { ArrowLeft, LogOut } from 'lucide-react';

export default function PanelSidebar({
    brandHref = '/',
    badge = '',
    badgeClassName = 'text-slate-400',
    badgeBelow = false,
    links = [],
    rootPath = '/',
    accent = 'purple',
    headerExtra = null,
}) {
    const { url } = usePage();

    const isActive = (path) => {
        if (path === rootPath) return url === rootPath;
        if (!url.startsWith(path)) return false;
        return !links.some(
            (other) => other.href !== path && other.href.startsWith(path) && url.startsWith(other.href)
        );
    };

    const handleLogout = (e) => {
        e.preventDefault();
        router.post('/logout');
    };

    const activeStyles =
        accent === 'emerald'
            ? { link: 'bg-emerald-50 text-emerald-700 border border-emerald-200', icon: 'text-emerald-600' }
            : { link: 'bg-brand-50 text-brand-800 border border-brand-200', icon: 'text-brand-700' };

    return (
        <aside className="w-60 bg-white border-r border-slate-200 flex flex-col shrink-0 h-full">
            {/* Brand */}
            <div className="h-14 sm:h-16 flex items-center justify-between px-5 border-b border-slate-200 shrink-0">
                <Link
                    href={brandHref}
                    className={badgeBelow ? 'flex flex-col items-start leading-none' : 'flex items-center gap-2'}
                >
                    <img src="/logo.png" width="148" height="32" className={badgeBelow ? 'h-6 w-auto' : 'h-7 w-auto'} alt={badge || 'Newbie'} />
                    {badge && (
                        <span
                            className={`uppercase tracking-wider font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 ${
                                badgeBelow ? 'text-[9px] mt-1' : 'text-[10px]'
                            } ${badgeClassName}`}
                        >
                            {badge}
                        </span>
                    )}
                </Link>
            </div>

            {headerExtra}

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
                {links.map((link) => {
                    const Icon = link.icon;
                    const active = isActive(link.href);
                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={`flex items-center gap-2.5 px-3 py-2.5 sm:py-2 rounded-lg text-xs font-semibold transition border ${
                                active
                                    ? activeStyles.link
                                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                        >
                            <Icon className={`w-4 h-4 shrink-0 ${active ? activeStyles.icon : 'text-slate-400'}`} />
                            <span className="truncate">{link.label}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* Footer: Back to Store & Logout */}
            <div className="border-t border-slate-200 p-3 space-y-1 shrink-0 pb-safe">
                <Link
                    href="/"
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Store</span>
                </Link>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-600 hover:bg-rose-50 transition text-xs font-semibold cursor-pointer"
                >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
}

