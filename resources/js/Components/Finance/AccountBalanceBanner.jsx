import React from 'react';
import { Wallet } from 'lucide-react';
import { balanceMeta, formatInr } from '../../utils/currency';

export default function AccountBalanceBanner({
    accountSummary,
    orderAmount = 0,
    alreadyPosted = false,
    note = 'Placing an order does not immediately debit your balance. Liability is posted only after admin confirmation.',
}) {
    if (!accountSummary) return null;

    const currentBalance = Number(accountSummary.current_balance || 0);
    const amount = Number(orderAmount || 0);
    const projectedBalance = alreadyPosted ? currentBalance : currentBalance - amount;
    const currentMeta = balanceMeta(currentBalance);
    const projectedMeta = balanceMeta(projectedBalance);

    return (
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                    <Wallet className="w-3.5 h-3.5 text-purple-600" />
                    <span>Account Khata</span>
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${currentMeta.badgeClass}`}>
                    {currentMeta.label}
                </span>
            </div>

            <div className="space-y-1 text-[11px]">
                <div className="flex justify-between text-slate-600">
                    <span>Current Balance</span>
                    <span className={`font-bold tabular-nums ${currentMeta.textClass}`}>{currentMeta.formatted}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                    <span>{alreadyPosted ? 'Confirmed Order Amount' : 'New Order Amount'}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{formatInr(amount)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200/70 pt-1 text-slate-800 font-bold">
                    <span>{alreadyPosted ? 'Current Balance' : 'Est. Balance After Confirmation'}</span>
                    <span className={`tabular-nums ${projectedMeta.textClass}`}>{projectedMeta.formatted}</span>
                </div>
            </div>

            {note && <p className="text-[10px] text-slate-500 leading-relaxed">{note}</p>}
        </div>
    );
}
