import React from 'react';
import { Link, usePage } from '@inertiajs/react';

export default function PayLaterNav({ rightAction = null }) {
    const { url } = usePage();
    const path = url.split('?')[0];

    const tabs = [
        { label: 'Pay Later Accounts', href: '/admin/pay-later' },
        { label: 'Receive Payment', href: '/admin/pay-later/receive-payment' },
        { label: 'Receipts', href: '/admin/pay-later/receipts' },
        { label: 'Refunds', href: '/admin/pay-later/refunds' },
    ];

    return (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 border-b border-slate-200/80 pb-3">
            <div className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => {
                    const active = path === tab.href;
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                active
                                    ? 'bg-purple-600 text-white shadow-xs'
                                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
            </div>
            {rightAction}
        </div>
    );
}
