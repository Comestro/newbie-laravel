import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import SearchBar from '../../../Components/SearchBar';
import PayLaterNav from './PayLaterNav';
import { formatInr } from '../../../utils/currency';

export default function Index({ metrics = {}, accounts = [], filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [role, setRole] = useState(filters.role || 'ALL');
    const [filter, setFilter] = useState(filters.filter || 'all');
    const [enableModalUser, setEnableModalUser] = useState(null);
    const [enableLimitInput, setEnableLimitInput] = useState('1000');
    const [enableLimitError, setEnableLimitError] = useState('');
    const [savingEnable, setSavingEnable] = useState(false);

    const applyFilters = (next = {}) => {
        router.get(
            '/admin/pay-later',
            {
                search: (next.search ?? search) || undefined,
                role: next.role ?? role,
                filter: next.filter ?? filter,
            },
            { preserveState: true, replace: true }
        );
    };

    const hasFilters = Boolean(search) || role !== 'ALL' || filter !== 'all';

    const resetFilters = () => {
        setSearch('');
        setRole('ALL');
        setFilter('all');
        router.get('/admin/pay-later', {}, { preserveState: true, replace: true });
    };

    return (
        <AdminLayout title="Pay Later Management" subtitle="Enable Pay Later, manage credit limits, and collect repayments">
            <Head title="Pay Later - Admin" />
            <PayLaterNav />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Outstanding Dues</p>
                    <p className="text-xl font-black text-rose-600 mt-1 tabular-nums">{formatInr(metrics.total_outstanding_dues)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Total Repayments</p>
                    <p className="text-xl font-black text-emerald-600 mt-1 tabular-nums">{formatInr(metrics.total_repayments)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Users With Dues</p>
                    <p className="text-xl font-black text-slate-900 mt-1 tabular-nums">{metrics.users_with_dues || 0}</p>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 flex flex-wrap gap-3 items-center shadow-xs">
                <SearchBar
                    value={search}
                    onChange={setSearch}
                    onSearch={(val) => applyFilters({ search: val })}
                    onClear={() => applyFilters({ search: '' })}
                    placeholder="Search name, phone, email, or shop..."
                    className="flex-1 min-w-[220px]"
                    size="md"
                />
                <select
                    value={role}
                    onChange={(e) => {
                        const val = e.target.value;
                        setRole(val);
                        applyFilters({ role: val });
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                    <option value="ALL">All Roles</option>
                    <option value="USER">Customers</option>
                    <option value="RETAILER">Retailers</option>
                </select>
                <select
                    value={filter}
                    onChange={(e) => {
                        const val = e.target.value;
                        setFilter(val);
                        applyFilters({ filter: val });
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                    <option value="all">All Users</option>
                    <option value="enabled">Pay Later Enabled</option>
                    <option value="due">With Outstanding Dues</option>
                </select>
                {hasFilters && (
                    <button
                        type="button"
                        onClick={resetFilters}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                    >
                        Reset
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500">
                            <tr>
                                <th className="py-3 px-4">User</th>
                                <th className="py-3 px-4">Role</th>
                                <th className="py-3 px-4 text-right">Credit Limit</th>
                                <th className="py-3 px-4 text-right">Outstanding Due</th>
                                <th className="py-3 px-4 text-right">Available Credit</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {accounts.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-8 text-center text-slate-400">No matching users found.</td>
                                </tr>
                            ) : (
                                accounts.map((acc) => (
                                    <tr key={acc.id} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-4">
                                            <p className="font-bold text-slate-900">{acc.name}</p>
                                            <p className="text-[11px] text-slate-500">
                                                {acc.shop_name ? `${acc.shop_name} • ` : ''}{acc.phone || acc.email}
                                            </p>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[10px]">
                                                {acc.role}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right font-semibold tabular-nums">{formatInr(acc.credit_limit)}</td>
                                        <td className={`py-3 px-4 text-right font-bold tabular-nums ${acc.outstanding_due > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                                            {formatInr(acc.outstanding_due)}
                                        </td>
                                        <td className="py-3 px-4 text-right font-bold text-purple-700 tabular-nums">
                                            {formatInr(acc.available_credit)}
                                        </td>
                                        <td className="py-3 px-4">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={Boolean(acc.pay_later_enabled)}
                                                onClick={() => {
                                                    const nextEnabled = !acc.pay_later_enabled;
                                                    if (nextEnabled && Number(acc.credit_limit) <= 0) {
                                                        setEnableModalUser(acc);
                                                        setEnableLimitInput('1000');
                                                        setEnableLimitError('');
                                                        return;
                                                    }
                                                    router.post(
                                                        `/admin/pay-later/users/${acc.id}/settings`,
                                                        {
                                                            pay_later_enabled: nextEnabled,
                                                            credit_limit: acc.credit_limit,
                                                        },
                                                        { preserveScroll: true }
                                                    );
                                                }}
                                                className="inline-flex items-center gap-2 cursor-pointer group"
                                                title={acc.pay_later_enabled ? 'Turn Pay Later OFF' : 'Turn Pay Later ON'}
                                            >
                                                <span
                                                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                                        acc.pay_later_enabled ? 'bg-emerald-500' : 'bg-slate-300'
                                                    }`}
                                                >
                                                    <span
                                                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                                            acc.pay_later_enabled ? 'translate-x-4.5' : 'translate-x-1'
                                                        }`}
                                                    />
                                                </span>
                                                <span
                                                    className={`text-[11px] font-bold ${
                                                        acc.pay_later_enabled ? 'text-emerald-700' : 'text-slate-500'
                                                    }`}
                                                >
                                                    {acc.pay_later_enabled ? 'ON' : 'OFF'}
                                                </span>
                                            </button>
                                        </td>
                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                            <Link
                                                href={`/admin/pay-later/users/${acc.id}`}
                                                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                                            >
                                                Manage
                                            </Link>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {enableModalUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const parsed = Number(enableLimitInput);
                            if (!Number.isFinite(parsed) || parsed < 0) {
                                setEnableLimitError('Please enter a valid credit limit (0 or higher).');
                                return;
                            }
                            setSavingEnable(true);
                            router.post(
                                `/admin/pay-later/users/${enableModalUser.id}/settings`,
                                {
                                    pay_later_enabled: true,
                                    credit_limit: parsed,
                                },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setEnableModalUser(null),
                                    onFinish: () => setSavingEnable(false),
                                }
                            );
                        }}
                        noValidate
                        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl border border-slate-200 space-y-4"
                    >
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Approve Pay Later Credit Limit</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Set and approve the credit limit for <span className="font-semibold text-slate-800">{enableModalUser.name}</span>.
                            </p>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Credit Limit (₹)</label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={enableLimitInput}
                                onChange={(e) => {
                                    setEnableLimitInput(e.target.value);
                                    setEnableLimitError('');
                                }}
                                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                                autoFocus
                            />
                            {enableLimitError && <p className="text-xs text-rose-600 mt-1">{enableLimitError}</p>}
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setEnableModalUser(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={savingEnable}
                                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                            >
                                {savingEnable ? 'Saving...' : 'Enable & Save Limit'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </AdminLayout>
    );
}
