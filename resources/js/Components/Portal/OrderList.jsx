import React from 'react';
import { Link } from '@inertiajs/react';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { getOrderStatusClass } from '../../utils/orderStatus';

export default function OrderList({ orders = [], isRetailer = false }) {
    if (orders.length === 0) {
        return (
            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-12 text-center shadow-xs">
                <div className="w-12 h-12 rounded-2xl bg-[#EDF5F0] text-[#14532D] flex items-center justify-center mx-auto mb-3 border border-[#D5E8DC]">
                    <ShoppingBag className="w-6 h-6" />
                </div>
                <h3 className="font-display font-semibold text-base text-stone-900">No orders found</h3>
                <p className="text-xs text-stone-500 mt-1">
                    {isRetailer
                        ? "You haven't placed any wholesale bulk orders yet."
                        : "You haven't placed any dairy or grocery orders yet."}
                </p>
                <Link
                    href={isRetailer ? '/retailer/quick-order' : '/'}
                    className="inline-block mt-4 px-4 py-2 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold rounded-xl text-xs transition shadow-xs"
                >
                    {isRetailer ? 'Open Quick Order' : 'Browse Fresh Dairy'}
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {orders.map((ord) => (
                <div
                    key={ord.id}
                    className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#14532D]/35 transition"
                >
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2.5">
                            <span className="font-mono font-bold text-sm text-stone-900">
                                #{ord.order_number}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getOrderStatusClass(ord.status)}`}>
                                {ord.status?.value || ord.status}
                            </span>
                        </div>
                        <p className="text-xs text-stone-500">
                            Placed on <span className="font-semibold text-stone-700">{new Date(ord.created_at).toLocaleDateString()}</span>
                            {' '}&bull;{' '}
                            <span>{ord.items?.length || 0} item{(ord.items?.length || 0) === 1 ? '' : 's'}</span>
                        </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EFE9DE]">
                        <div className="text-left sm:text-right">
                            <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider block">Total Amount</span>
                            <span className="text-sm font-extrabold text-stone-900 tabular-nums">₹{Number(ord.total_amount).toLocaleString()}</span>
                        </div>

                        <Link
                            href={`/order-view/${ord.order_number || ord.id}`}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EDF5F0] text-stone-700 hover:text-[#14532D] text-xs font-bold border border-[#E6DFD3] transition"
                        >
                            <span>View Details</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </div>
            ))}
        </div>
    );
}
