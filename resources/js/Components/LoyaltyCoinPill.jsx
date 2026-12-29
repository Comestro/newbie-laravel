import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Coins } from 'lucide-react';

export default function LoyaltyCoinPill() {
    const { url, props } = usePage();
    const user = props?.auth?.user;

    if (!user) return null;

    return (
        <Link
            href="/loyalty"
            className={`inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg border text-xs font-semibold transition shrink-0 tabular-nums select-none ${
                url.startsWith('/loyalty')
                    ? 'bg-amber-100 border-amber-300 text-amber-900'
                    : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
            }`}
            aria-label={`Loyalty Points: ${user.loyalty_points ?? 0}`}
            title={`Loyalty Points: ${user.loyalty_points ?? 0}`}
        >
            <Coins className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{Number(user.loyalty_points ?? 0).toLocaleString('en-IN')}</span>
        </Link>
    );
}

