import React from 'react';
import { Link, usePage } from '@inertiajs/react';

export default function FinanceNav() {
    const { url } = usePage();
    const path = url.split('?')[0];

    const tabs = [
        { label: 'Overview', href: '/admin/finance' },
        { label: 'User Accounts', href: '/admin/finance/accounts' },
        { label: 'Receive Payment', href: '/admin/finance/receive-payment' },
        { label: 'Transactions', href: '/admin/finance/transactions' },
        { label: 'Outstanding Dues', href: '/admin/finance/dues' },
        { label: 'Advance Balances', href: '/admin/finance/advances' },
        { label: 'Receipts', href: '/admin/finance/receipts' },
        { label: 'Refunds', href: '/admin/finance/refunds' },
    ];

    return (
        <div className="flex flex-wrap gap-1.5 mb-5 border-b border-slate-200/80 pb-3">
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
    );
}
