import React, { useState } from "react";
import { Head, Link, router } from "@inertiajs/react";
import AdminLayout from "../../../Layouts/AdminLayout";
import SearchBar from "../../../Components/SearchBar";
import FinanceNav from "./FinanceNav";
import { balanceMeta, formatInr } from "../../../utils/currency";

export default function Accounts({ accounts = [], filters = {} }) {
    const [search, setSearch] = useState(filters.search || "");
    const [role, setRole] = useState(filters.role || "ALL");
    const [balance, setBalance] = useState(filters.balance || "all");

    const applyFilters = (
        nextSearch = search,
        nextRole = role,
        nextBalance = balance,
    ) => {
        router.get(
            "/admin/finance/accounts",
            {
                search: nextSearch || undefined,
                role: nextRole,
                balance: nextBalance,
            },
            { preserveState: true, replace: true },
        );
    };

    const hasFilters = Boolean(search) || role !== "ALL" || balance !== "all";

    const resetFilters = () => {
        setSearch("");
        setRole("ALL");
        setBalance("all");
        router.get(
            "/admin/finance/accounts",
            {},
            { preserveState: true, replace: true },
        );
    };

    return (
        <AdminLayout
            title="User Financial Accounts"
            subtitle="Monitor customer and retailer balances, dues, and advances"
        >
            <Head title="User Accounts - Finance" />
            <FinanceNav />

            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 mb-5 flex flex-wrap gap-3 items-center shadow-xs">
                <SearchBar
                    value={search}
                    onChange={setSearch}
                    onSearch={(val) => applyFilters(val, role, balance)}
                    onClear={() => applyFilters("", role, balance)}
                    placeholder="Search name, phone, email, or shop..."
                    className="flex-1 min-w-[220px]"
                    size="md"
                />
                <select
                    value={role}
                    onChange={(e) => {
                        const nextRole = e.target.value;
                        setRole(nextRole);
                        applyFilters(search, nextRole, balance);
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                    <option value="ALL">All Roles</option>
                    <option value="USER">Customers</option>
                    <option value="RETAILER">Retailers</option>
                </select>
                <select
                    value={balance}
                    onChange={(e) => {
                        const nextBalance = e.target.value;
                        setBalance(nextBalance);
                        applyFilters(search, role, nextBalance);
                    }}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                    <option value="all">All Balances</option>
                    <option value="due">Outstanding Dues</option>
                    <option value="advance">Advance Balances</option>
                    <option value="settled">Settled (₹0)</option>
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
                                <th className="py-3 px-4 text-right">
                                    Purchases
                                </th>
                                <th className="py-3 px-4 text-right">
                                    Payments
                                </th>
                                <th className="py-3 px-4 text-right">
                                    Current Balance
                                </th>
                                <th className="py-3 px-4 text-right">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {accounts.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={6}
                                        className="py-8 text-center text-slate-400"
                                    >
                                        No matching accounts found.
                                    </td>
                                </tr>
                            ) : (
                                accounts.map((acc) => {
                                    const bm = balanceMeta(acc.current_balance);
                                    const hasFilters =
                                        Boolean(search) ||
                                        role !== "ALL" ||
                                        balance !== "all";

                                    const resetFilters = () => {
                                        setSearch("");
                                        setRole("ALL");
                                        setBalance("all");
                                        router.get(
                                            "/admin/finance/accounts",
                                            {},
                                            {
                                                preserveState: true,
                                                replace: true,
                                            },
                                        );
                                    };

                                    return (
                                        <tr
                                            key={acc.id}
                                            className="hover:bg-slate-50/70"
                                        >
                                            <td className="py-3 px-4">
                                                <p className="font-bold text-slate-900">
                                                    {acc.name}
                                                </p>
                                                <p className="text-[11px] text-slate-500">
                                                    {acc.shop_name
                                                        ? `${acc.shop_name} • `
                                                        : ""}
                                                    {acc.phone || acc.email}
                                                </p>
                                            </td>
                                            <td className="py-3 px-4">
                                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[10px]">
                                                    {acc.role}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right font-semibold tabular-nums">
                                                {formatInr(acc.total_purchases)}
                                            </td>
                                            <td className="py-3 px-4 text-right font-semibold text-emerald-700 tabular-nums">
                                                {formatInr(acc.total_payments)}
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <span
                                                    className={`font-bold tabular-nums ${bm.textClass}`}
                                                >
                                                    {bm.formatted}
                                                </span>
                                                <span
                                                    className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold border ${bm.badgeClass}`}
                                                >
                                                    {bm.label}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                                                <Link
                                                    href={`/admin/finance/accounts/${acc.id}`}
                                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                                                >
                                                    View
                                                </Link>
                                                <Link
                                                    href={`/admin/finance/receive-payment?user_id=${acc.id}`}
                                                    className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold"
                                                >
                                                    Receive Payment
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AdminLayout>
    );
}
