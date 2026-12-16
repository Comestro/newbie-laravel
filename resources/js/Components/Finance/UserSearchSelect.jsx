import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { balanceMeta, formatInr } from '../../utils/currency';

function formatUserLabel(user) {
    if (!user) return '';
    return `${user.name} (${user.role}${user.shop_name ? ` • ${user.shop_name}` : ''})`;
}

export default function UserSearchSelect({
    users = [],
    value = '',
    onChange,
    label = 'Customer / Retailer',
    placeholder = 'Search or select customer / retailer...',
    error = '',
    balanceField = 'current_balance',
    balanceMode = 'signed',
    onMissingSelection,
}) {
    const selectedUser = users.find((u) => String(u.id) === String(value));
    const [query, setQuery] = useState(selectedUser ? formatUserLabel(selectedUser) : '');
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        if (selectedUser) {
            setQuery(formatUserLabel(selectedUser));
        } else if (!value) {
            setQuery('');
        }
    }, [value, selectedUser?.id]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredUsers = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q || (selectedUser && query === formatUserLabel(selectedUser))) {
            return users;
        }
        return users.filter((u) => {
            const haystack = [u.name, u.phone, u.shop_name, u.role]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(q);
        });
    }, [users, query, selectedUser]);

    const handleSelect = (u) => {
        onChange?.(String(u.id));
        setQuery(formatUserLabel(u));
        setOpen(false);
    };

    const handleClear = () => {
        onChange?.('');
        setQuery('');
        setOpen(true);
    };

    return (
        <div ref={dropdownRef} className="relative">
            {label && <label className="text-xs font-semibold text-slate-700">{label}</label>}
            <div className="relative mt-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                    type="text"
                    value={query}
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        if (value) onChange?.('');
                        onMissingSelection?.('');
                        setOpen(true);
                    }}
                    placeholder={placeholder}
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-14 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-400"
                />
                <div className="absolute right-2.5 flex items-center gap-1">
                    {(query || value) && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                            title="Clear"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setOpen((prev) => !prev)}
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                </div>
            </div>

            {open && (
                <div className="absolute z-30 mt-1.5 w-full max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                        <div className="px-3.5 py-4 text-xs text-slate-400 text-center">
                            No matching customer or retailer found.
                        </div>
                    ) : (
                        filteredUsers.map((u) => {
                            const rawAmount = u[balanceField] ?? 0;
                            const bm = balanceMode === 'advance' ? null : balanceMeta(rawAmount);
                            const active = String(u.id) === String(value);
                            return (
                                <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => handleSelect(u)}
                                    className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 hover:bg-purple-50/70 transition cursor-pointer ${
                                        active ? 'bg-purple-50 font-semibold' : ''
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-900 truncate">
                                            {u.name}
                                            <span className="ml-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                                {u.role}
                                            </span>
                                        </p>
                                        {(u.shop_name || u.phone) && (
                                            <p className="text-[11px] text-slate-500 truncate">
                                                {[u.shop_name, u.phone].filter(Boolean).join(' • ')}
                                            </p>
                                        )}
                                    </div>
                                    <span className={`font-bold tabular-nums whitespace-nowrap ${bm ? bm.textClass : 'text-emerald-700'}`}>
                                        {bm ? bm.formatted : formatInr(rawAmount)}
                                    </span>
                                </button>
                            );
                        })
                    )}
                </div>
            )}

            {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
        </div>
    );
}
