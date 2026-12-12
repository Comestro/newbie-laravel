import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Coins, Crown, History, X } from 'lucide-react';

export default function UserLoyaltyMembershipCard({ user, transactions = [], compact = false }) {
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const isMember = Boolean(user?.is_member);
    const points = Number(user?.loyalty_points || 0);

    const formatDate = (dateStr) => {
        if (!dateStr) return null;
        return new Date(dateStr).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    return (
        <>
            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9DE] pb-3">
                    <h2 className="font-display text-base font-semibold text-stone-900 flex items-center gap-2">
                        <Crown className="w-4 h-4 text-amber-600" />
                        <span>Membership &amp; Loyalty Points</span>
                    </h2>
                    <div className="flex items-center gap-2">
                        <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                isMember
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-[#FAF7F2] text-stone-600 border-[#E6DFD3]'
                            }`}
                        >
                            <Crown className="w-3 h-3" />
                            <span>{isMember ? 'Active Member' : 'Not a Member'}</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => setShowHistoryModal(true)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#EDF5F0] hover:bg-[#D5E8DC] text-[#14532D] text-[11px] font-bold transition cursor-pointer"
                        >
                            <History className="w-3.5 h-3.5" />
                            <span>History</span>
                        </button>
                    </div>
                </div>

                <div className={`grid ${compact ? 'grid-cols-2 gap-3' : 'grid-cols-1 sm:grid-cols-4 gap-4'} text-xs`}>
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Membership Status
                        </span>
                        <p className={`font-bold mt-1 ${isMember ? 'text-[#14532D]' : user?.membership_paid_at ? 'text-rose-600' : 'text-stone-700'}`}>
                            {isMember ? 'Active' : user?.membership_paid_at ? 'Expired' : 'Inactive'}
                        </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Last Paid On
                        </span>
                        <p className="font-semibold text-stone-800 mt-1">
                            {formatDate(user?.membership_paid_at) || '—'}
                        </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Valid Until
                        </span>
                        <p className="font-semibold text-stone-800 mt-1">
                            {formatDate(user?.membership_expires_at) || '—'}
                        </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/80">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1">
                            <Coins className="w-3 h-3" /> Available Points
                        </span>
                        <p className="text-base font-extrabold text-amber-900 mt-0.5 tabular-nums">
                            {points.toLocaleString()} pts
                        </p>
                    </div>
                </div>
            </div>

            {/* Right-Side Slide-Over Modal for Points History */}
            {showHistoryModal && createPortal(
                <div
                    className="fixed inset-0 z-50 !mt-0 flex justify-end bg-stone-950/40 backdrop-blur-[1px]"
                    onClick={() => setShowHistoryModal(false)}
                >
                    <div
                        className="w-full max-w-md bg-[#FFFDF9] h-screen shadow-2xl border-l border-[#E6DFD3] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-4 bg-[#FAF7F2] border-b border-[#EFE9DE] flex items-center justify-between gap-3">
                            <div>
                                <h3 className="font-display text-base font-semibold text-stone-900 flex items-center gap-2">
                                    <History className="w-4 h-4 text-[#14532D]" />
                                    <span>Points &amp; Membership History</span>
                                </h3>
                                <p className="text-[11px] text-stone-500 mt-0.5">
                                    Available Balance:{' '}
                                    <span className="font-bold text-[#14532D]">{points.toLocaleString()} pts</span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowHistoryModal(false)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-[#F4EFE6] transition cursor-pointer"
                                aria-label="Close modal"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5">
                            {transactions.length === 0 ? (
                                <div className="text-center py-12 text-xs text-stone-400">
                                    <History className="w-8 h-8 mx-auto mb-2 text-stone-300" />
                                    <p className="font-semibold text-stone-600">No loyalty activity yet</p>
                                    <p className="text-[11px] mt-0.5">Membership and points transactions will appear here.</p>
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {transactions.map((tx) => (
                                        <div
                                            key={tx.id}
                                            className="p-3.5 rounded-xl border border-[#E6DFD3] bg-white shadow-2xs flex items-start justify-between gap-3 text-xs"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] text-stone-700 text-[10px] font-bold">
                                                        {tx.type}
                                                    </span>
                                                    <span className="text-[11px] text-stone-400">
                                                        {formatDate(tx.created_at)}
                                                    </span>
                                                </div>
                                                <p className="font-medium text-stone-800 leading-snug">{tx.description}</p>
                                                {tx.amount && Number(tx.amount) > 0 && (
                                                    <p className="text-[11px] text-stone-500 font-mono">
                                                        Amount: ₹{Number(tx.amount).toFixed(2)}
                                                    </p>
                                                )}
                                            </div>
                                            <span
                                                className={`font-bold whitespace-nowrap shrink-0 ${
                                                    tx.points > 0
                                                        ? 'text-[#14532D]'
                                                        : tx.points < 0
                                                        ? 'text-rose-600'
                                                        : 'text-stone-500'
                                                }`}
                                            >
                                                {tx.points > 0 ? `+${tx.points}` : tx.points} pts
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
