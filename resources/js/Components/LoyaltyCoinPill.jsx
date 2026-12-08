import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Coins } from 'lucide-react';

export default function LoyaltyCoinPill() {
    const { url, props } = usePage();
    const user = props?.auth?.user;

    return (
        <Link
            href={user ? '/loyalty' : '/login'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-bold transition shrink-0 ${
                url.startsWith('/loyalty')
                    ? 'bg-amber-100 border-amber-300 text-amber-800'
                    : 'bg-amber-50/80 hover:bg-amber-100 border-amber-200/80 text-amber-700'
            }`}
            aria-label="Loyalty Coins"
            title={user ? `Loyalty Points: ${user.loyalty_points ?? 0}` : 'Loyalty Coins'}
        >
            <Coins className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{user ? (user.loyalty_points ?? 0) : 'Coins'}</span>
        </Link>
    );
}

