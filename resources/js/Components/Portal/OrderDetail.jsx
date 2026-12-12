import React from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeft, MapPin, Receipt, Package } from 'lucide-react';
import { getOrderStatusClass } from '../../utils/orderStatus';

export default function OrderDetail({ order, backUrl = '/my-orders' }) {
    const items = order.items || [];
    const address = order.address || {};

    return (
        <div className="space-y-4">
            <Link
                href={backUrl}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14532D] hover:text-[#0D351D]"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Orders</span>
            </Link>

            {/* Status Bar */}
            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div>
                    <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider block">Status</span>
                    <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${getOrderStatusClass(order.status)}`}>
                        {order.status?.value || order.status}
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    {order.invoice && (
                        <a
                            href={`/order-view/${order.order_number}/invoice`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14532D] hover:bg-[#0D351D] text-white text-xs font-bold transition shadow-2xs"
                        >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>View Invoice ({order.invoice.invoice_number})</span>
                        </a>
                    )}
                    <div className="text-right">
                        <span className="text-[10px] text-stone-400 uppercase font-bold tracking-wider block">Placed On</span>
                        <span className="text-xs font-medium text-stone-700">
                            {new Date(order.created_at).toLocaleString()}
                        </span>
                    </div>
                </div>
            </div>

            {/* Admin Note */}
            {order.admin_notes && (
                <div className="bg-amber-50 rounded-2xl border border-amber-200 p-4 text-xs text-amber-950">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-amber-800 block mb-0.5">
                        Note from Store
                    </span>
                    <p className="leading-relaxed">{order.admin_notes}</p>
                </div>
            )}

            {/* Items */}
            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                <h3 className="font-display font-semibold text-base text-stone-900 mb-3 flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#14532D]" />
                    <span>Order Items ({items.length})</span>
                </h3>
                <div className="divide-y divide-[#EFE9DE]">
                    {items.map((item) => (
                        <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold text-stone-900">{item.product_name}</p>
                                <p className="text-[11px] text-stone-500">
                                    Variant: {item.variant_name} &bull; Qty: {item.quantity} &times; ₹{Number(item.price).toLocaleString()}
                                </p>
                            </div>
                            <span className="text-xs font-extrabold text-stone-900 tabular-nums">
                                ₹{Number(item.total).toLocaleString()}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="border-t border-[#EFE9DE] mt-4 pt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between text-stone-500">
                        <span>Subtotal</span>
                        <span className="tabular-nums">₹{Number(order.subtotal || order.total_amount).toLocaleString()}</span>
                    </div>
                    {Number(order.offer_discount) > 0 && (
                        <div className="flex justify-between text-[#14532D]">
                            <span>Offer Discount {order.offer_title ? `(${order.offer_title})` : ''}</span>
                            <span className="tabular-nums">-₹{Number(order.offer_discount).toLocaleString()}</span>
                        </div>
                    )}
                    {order.coupon_discount > 0 && (
                        <div className="flex justify-between text-[#14532D]">
                            <span>Coupon Discount ({order.coupon_code})</span>
                            <span className="tabular-nums">-₹{Number(order.coupon_discount).toLocaleString()}</span>
                        </div>
                    )}
                    {(Number(order.discount || 0) - Number(order.coupon_discount || 0) - Number(order.offer_discount || 0)) > 0 && (
                        <div className="flex justify-between text-[#14532D]">
                            <span>Loyalty Discount {order.points_used > 0 ? `(${order.points_used.toLocaleString()} pts)` : ''}</span>
                            <span className="tabular-nums">-₹{Number((Number(order.discount || 0) - Number(order.coupon_discount || 0) - Number(order.offer_discount || 0)).toFixed(2)).toLocaleString()}</span>
                        </div>
                    )}
                    {order.delivery_fee > 0 && (
                        <div className="flex justify-between text-stone-500">
                            <span>Delivery Fee</span>
                            <span className="tabular-nums">₹{Number(order.delivery_fee).toLocaleString()}</span>
                        </div>
                    )}
                    <div className="flex justify-between text-sm font-extrabold text-stone-900 pt-2.5 border-t border-[#EFE9DE] tabular-nums">
                        <span>Total Paid</span>
                        <span>₹{Number(order.total_amount).toLocaleString()}</span>
                    </div>
                </div>
            </div>

            {/* Delivery Details */}
            {address && (address.line1 || address.city) && (
                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                    <h3 className="font-display font-semibold text-base text-stone-900 mb-2 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#14532D]" />
                        <span>Delivery Address</span>
                    </h3>
                    <p className="text-xs text-stone-600 leading-relaxed">
                        {address.label && <span className="font-bold text-stone-900">[{address.label}] </span>}
                        {address.line1}
                        {address.line2 ? `, ${address.line2}` : ''}
                        {address.city ? `, ${address.city}` : ''}
                        {address.state ? `, ${address.state}` : ''}
                        {address.pincode ? ` - ${address.pincode}` : ''}
                    </p>
                    {address.phone && (
                        <p className="text-xs text-stone-500 mt-1">Phone: {address.phone}</p>
                    )}
                </div>
            )}
        </div>
    );
}
