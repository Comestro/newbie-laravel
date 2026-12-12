import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Coins } from 'lucide-react';

export default function LoyaltyCoinPill() {
    const { url, props } = usePage();
    const user = props?.auth?.user;

    return (
        <Link
            href={user ? '/loyalty' : '/login'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition shrink-0 ${
                url.startsWith('/loyalty')
                    ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-2xs'
                    : 'bg-[#FEF3C7]/75 hover:bg-amber-100 border-amber-200/90 text-amber-900'
            }`}
            aria-label="Loyalty Coins"
            title={user ? `Loyalty Points: ${user.loyalty_points ?? 0}` : 'Loyalty Coins'}
        >
            <Coins className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="tabular-nums">{user ? (user.loyalty_points ?? 0) : 'Coins'}</span>
        </Link>
    );
}
