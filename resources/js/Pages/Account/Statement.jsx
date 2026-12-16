import React from 'react';
import { Head } from '@inertiajs/react';
import { Printer, X } from 'lucide-react';
import { balanceMeta, formatInr } from '../../utils/currency';

export default function Statement({
    accountUser = {},
    business = {},
    filters = {},
    openingBalance = 0,
    closingBalance = 0,
    totalDebits = 0,
    totalCredits = 0,
    entries = [],
}) {
    const openMeta = balanceMeta(openingBalance);
    const closeMeta = balanceMeta(closingBalance);

    return (
        <div className="min-h-screen bg-slate-100 text-slate-900 py-8 px-4 print:bg-white print:p-0">
            <Head title={`Statement - ${accountUser.name || 'Account'}`} />

            <div className="max-w-4xl mx-auto mb-4 flex justify-end gap-2 print:hidden">
                <button
                    type="button"
                    onClick={() => window.history.back()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                    <span>Back</span>
                </button>
                <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold cursor-pointer"
                >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / Save PDF</span>
                </button>
            </div>

            <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 print:shadow-none print:border-0">
                <div className="flex flex-col sm:flex-row sm:justify-between gap-4 pb-5 border-b border-slate-200">
                    <div>
                        <p className="text-xl font-black text-purple-600">{business.store_name || 'Newbie Service'}</p>
                        <p className="text-xs text-slate-500 mt-1">{business.store_address}</p>
                        <p className="text-xs text-slate-500">{business.store_phone} • {business.store_email}</p>
                    </div>
                    <div className="sm:text-right text-xs">
                        <h1 className="text-lg font-extrabold text-slate-900">ACCOUNT STATEMENT</h1>
                        <p className="text-slate-600 mt-1"><strong>Account:</strong> {accountUser.name} ({accountUser.role})</p>
                        {accountUser.shop_name && <p className="text-slate-600"><strong>Shop:</strong> {accountUser.shop_name}</p>}
                        {(filters.from || filters.to) && (
                            <p className="text-slate-500">Period: {filters.from || 'Start'} to {filters.to || 'Today'}</p>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5 text-xs">
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-slate-400">Opening Balance</p>
                        <p className={`font-bold mt-1 ${openMeta.textClass}`}>{openMeta.formatted}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-slate-400">Total Debits</p>
                        <p className="font-bold text-rose-600 mt-1">{formatInr(totalDebits)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-slate-400">Total Credits</p>
                        <p className="font-bold text-emerald-600 mt-1">{formatInr(totalCredits)}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-3">
                        <p className="text-slate-400">Closing Balance</p>
                        <p className={`font-bold mt-1 ${closeMeta.textClass}`}>{closeMeta.formatted}</p>
                    </div>
                </div>

                <table className="w-full text-left text-xs border border-slate-200 rounded-xl overflow-hidden">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold">
                        <tr>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Particulars</th>
                            <th className="py-2.5 px-3 text-right">Debit</th>
                            <th className="py-2.5 px-3 text-right">Credit</th>
                            <th className="py-2.5 px-3 text-right">Balance</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {entries.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="py-6 text-center text-slate-400">No entries in this period.</td>
                            </tr>
                        ) : (
                            entries.map((entry) => {
                                const bm = balanceMeta(entry.balance_after);
                                return (
                                    <tr key={entry.id}>
                                        <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">
                                            {new Date(entry.created_at).toLocaleDateString('en-IN')}
                                        </td>
                                        <td className="py-2.5 px-3 font-medium text-slate-800">{entry.description || entry.type}</td>
                                        <td className="py-2.5 px-3 text-right text-rose-600 tabular-nums">
                                            {Number(entry.debit) > 0 ? formatInr(entry.debit) : '—'}
                                        </td>
                                        <td className="py-2.5 px-3 text-right text-emerald-600 tabular-nums">
                                            {Number(entry.credit) > 0 ? formatInr(entry.credit) : '—'}
                                        </td>
                                        <td className={`py-2.5 px-3 text-right font-bold tabular-nums ${bm.textClass}`}>
                                            {bm.formatted}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
