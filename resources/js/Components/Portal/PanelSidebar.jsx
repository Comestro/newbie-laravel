import React from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { ArrowLeft, LogOut } from 'lucide-react';

export default function PanelSidebar({
    brandHref = '/',
    badge = '',
    badgeClassName = 'text-amber-300',
    badgeBelow = false,
    links = [],
    rootPath = '/',
    accent = 'forest',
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
            ? { link: 'bg-amber-300/15 text-amber-200 border border-amber-300/25', icon: 'text-amber-300' }
            : { link: 'bg-amber-300/15 text-amber-200 border border-amber-300/25', icon: 'text-amber-300' };

    return (
        <aside className="w-60 bg-[#0D351D] text-emerald-50 border-r border-emerald-950/60 flex flex-col shrink-0 h-full">
            {/* Brand */}
            <div className="h-16 flex items-center justify-between px-5 border-b border-emerald-800/60 shrink-0">
                <Link
                    href={brandHref}
                    className={badgeBelow ? 'flex flex-col items-start leading-none' : 'flex items-center gap-2.5'}
                >
                    <span className="inline-flex items-center bg-[#FFFDF9] px-2.5 py-1 rounded-lg shadow-2xs">
                        <img src="/logo.png" width="148" height="32" className={badgeBelow ? 'h-5 w-auto' : 'h-6 w-auto'} alt={badge || 'Newbie'} />
                    </span>
                    {badge && (
                        <span
                            className={`uppercase tracking-wider font-extrabold ${
                                badgeBelow ? 'text-[10px] mt-1.5' : 'text-[10px] px-2 py-0.5 rounded-full bg-amber-300/15 border border-amber-300/25'
                            } ${badgeClassName}`}
                        >
                            {badge}
                        </span>
                    )}
                </Link>
            </div>

            {headerExtra}

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                {links.map((link) => {
                    const Icon = link.icon;
                    const active = isActive(link.href);
                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                                active
                                    ? activeStyles.link
                                    : 'text-emerald-100/75 hover:text-white hover:bg-white/10 border border-transparent'
                            }`}
                        >
                            <Icon className={`w-4 h-4 ${active ? activeStyles.icon : 'text-emerald-300/60'}`} />
                            <span>{link.label}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* Footer: Back to Store & Logout */}
            <div className="border-t border-emerald-800/60 p-3 space-y-1 shrink-0">
                <Link
                    href="/"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-emerald-100/75 hover:text-white hover:bg-white/10 transition"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Store</span>
                </Link>
                <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-rose-200 hover:bg-rose-500/20 hover:text-white transition text-xs font-semibold cursor-pointer"
                >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                </button>
            </div>
        </aside>
    );
}
