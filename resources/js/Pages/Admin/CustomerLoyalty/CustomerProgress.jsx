import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Award, Coins } from 'lucide-react';

export default function CustomerProgress({ customer, progress, transactions = [] }) {
    return (
        <AdminLayout
            title={`Loyalty Progress: ${customer.name}`}
            subtitle={customer.email}
            action={(
                <Link
                    href="/admin/customer-loyalty"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#14532D]"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Shopping Levels</span>
                </Link>
            )}
        >
            <Head title={`${customer.name} Loyalty Progress - Admin Console`} />

            <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                        <p className="text-[11px] font-bold uppercase text-stone-400">Lifetime Shopping</p>
                        <p className="text-2xl font-extrabold text-[#14532D] mt-1 tabular-nums">₹{Number(progress?.lifetime_spending || 0).toLocaleString()}</p>
                    </div>
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                        <p className="text-[11px] font-bold uppercase text-stone-400">Current Level</p>
                        <p className="font-display text-xl font-semibold text-stone-900 mt-1">{progress?.current_level?.name || 'None'}</p>
                    </div>
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                        <p className="text-[11px] font-bold uppercase text-stone-400">Next Level</p>
                        <p className="text-sm font-bold text-stone-800 mt-1">
                            {progress?.next_level
                                ? `${progress.next_level.name} (₹${Number(progress.amount_to_next_level || 0).toLocaleString()} away)`
                                : 'Top Level Reached'}
                        </p>
                    </div>
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                        <p className="text-[11px] font-bold uppercase text-stone-400">Loyalty Wallet</p>
                        <p className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">{Number(customer.loyalty_points || 0).toLocaleString()} pts</p>
                    </div>
                </div>

                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs space-y-3">
                    <h3 className="font-display text-base font-semibold text-stone-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#14532D]" />
                        <span>Level History</span>
                    </h3>
                    {(progress?.level_histories || []).length === 0 ? (
                        <p className="text-xs text-stone-400">No level history recorded yet.</p>
                    ) : (
                        <div className="space-y-2">
                            {progress.level_histories.map((h) => (
                                <div key={h.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                    <div>
                                        <p className="font-bold text-stone-800">{h.level?.name}</p>
                                        <p className="text-[11px] text-stone-500">
                                            At ₹{Number(h.lifetime_spending_at_upgrade || 0).toLocaleString()}
                                            {h.qualifying_order?.order_number ? ` • Order #${h.qualifying_order.order_number}` : ''}
                                        </p>
                                    </div>
                                    <span className={`font-bold ${h.reward_reversed ? 'text-rose-600' : 'text-[#14532D]'}`}>
                                        {h.reward_reversed ? 'Reversed' : `+${h.reward_points_awarded} pts`}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs space-y-3">
                    <h3 className="font-display text-base font-semibold text-stone-900 flex items-center gap-2">
                        <Coins className="w-4 h-4 text-amber-600" />
                        <span>Loyalty Transactions</span>
                    </h3>
                    {transactions.length === 0 ? (
                        <p className="text-xs text-stone-400">No loyalty transactions yet.</p>
                    ) : (
                        <div className="divide-y divide-[#EFE9DE]">
                            {transactions.map((tx) => (
                                <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                                    <div>
                                        <p className="font-semibold text-stone-800">{tx.description}</p>
                                        <p className="text-[11px] text-stone-400">{tx.type} &bull; {new Date(tx.created_at).toLocaleDateString('en-IN')}</p>
                                    </div>
                                    <span className={`font-bold tabular-nums ${tx.points >= 0 ? 'text-[#14532D]' : 'text-rose-600'}`}>
                                        {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}

