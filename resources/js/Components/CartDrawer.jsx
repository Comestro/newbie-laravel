import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';
import DirectQtyInput from './DirectQtyInput';

export default function CartDrawer() {
    const { auth } = usePage().props;
    const isRetailer = Boolean(auth?.user?.is_retailer || auth?.user?.role === 'retailer');
    const {
        isCartOpen,
        closeCart,
        items,
        subtotal,
        updateQuantity,
    } = useCart();

    const deliveryCharge = subtotal > 199 || subtotal === 0 ? 0 : 25;
    const grandTotal = subtotal + deliveryCharge;

    const formatMoney = (value) => {
        const num = Number(value || 0);
        return Number.isInteger(num)
            ? num.toLocaleString('en-IN')
            : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    if (!isCartOpen) return null;

    return (
        <div
            className="relative z-[60] font-sans"
            aria-labelledby="slide-over-title"
            role="dialog"
            aria-modal="true"
        >
            {/* Subtle backdrop */}
            <div
                onClick={closeCart}
                className="fixed inset-0 bg-slate-900/35 transition-opacity"
            />

            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="pointer-events-none fixed inset-x-0 bottom-0 sm:inset-x-auto sm:inset-y-0 sm:right-0 flex max-w-full sm:pl-10">
                        <div className="pointer-events-auto w-screen sm:max-w-md flex flex-col max-h-[86dvh] sm:h-full sm:max-h-none">
                            <div className="flex flex-col max-h-[86dvh] sm:h-full sm:max-h-none bg-white rounded-t-2xl sm:rounded-none border-t border-slate-200 sm:border-t-0 sm:border-l overflow-hidden">
                                {/* Android Bottom Sheet Drag Handle (mobile only) */}
                                <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white rounded-t-2xl">
                                    <span className="w-10 h-1 rounded-full bg-slate-300" />
                                </div>
                                {/* Header */}
                                <div className="flex items-center justify-between px-5 py-3 sm:py-4 border-b border-slate-200 bg-white">
                                    <h2 className="text-base font-bold text-slate-900" id="slide-over-title">
                                        Order Cart
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={closeCart}
                                        className="rounded-lg w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 text-xl leading-none transition cursor-pointer"
                                        aria-label="Close cart"
                                    >
                                        &times;
                                    </button>
                                </div>

                                {/* Scrollable Content */}
                                <div className="flex-1 overflow-y-auto bg-[#f7f6f9] p-4 space-y-3">
                                    {items.length === 0 ? (
                                        <div className="text-center py-20 px-6 bg-white rounded-xl border border-slate-200">
                                            <div className="text-4xl mb-3">📦</div>
                                            <h3 className="text-base font-bold text-slate-800">
                                                Your order cart is empty
                                            </h3>
                                            <p className="text-xs text-slate-500 mt-1 mb-5">
                                                Add products from the wholesale catalog to place an order.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={closeCart}
                                                className="px-5 py-2 bg-brand-700 text-white font-semibold rounded-lg text-xs hover:bg-brand-800 transition cursor-pointer"
                                            >
                                                Browse Catalog
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Items List */}
                                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                                                <ul role="list" className="divide-y divide-slate-100">
                                                    {items.map((item) => (
                                                        <li key={item.id} className="flex py-3.5 first:pt-0 last:pb-0">
                                                            {/* Image */}
                                                            <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-center">
                                                                {item.image_url ? (
                                                                    <img
                                                                        src={item.image_url}
                                                                        alt={item.name}
                                                                        className="h-full w-full object-cover object-center"
                                                                    />
                                                                ) : (
                                                                    <div className="text-xl">📦</div>
                                                                )}
                                                            </div>

                                                            <div className="ml-3 flex flex-1 min-w-0 flex-col justify-between gap-2">
                                                                <div className="flex justify-between items-start gap-2.5">
                                                                    <div className="min-w-0 flex-1">
                                                                        <h3 className="font-semibold text-slate-900 text-xs sm:text-[13px] leading-snug line-clamp-2">
                                                                            {item.name ? item.name.split(' - ')[0] : ''}
                                                                        </h3>
                                                                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                                                            {item.unit_size}
                                                                        </span>
                                                                    </div>

                                                                    <div className="text-right shrink-0">
                                                                        <div className="text-[10px] text-slate-400 line-through tabular-nums">
                                                                            ₹{formatMoney(Math.round(item.price * 1.2))}
                                                                        </div>
                                                                        <div className="font-bold text-slate-900 text-[13px] tabular-nums">
                                                                            ₹{formatMoney(item.price)}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                                                                    <div>
                                                                        <span className="text-[11px] text-slate-500">Quantity</span>
                                                                        {isRetailer && item.min_bulk_qty > 1 && (
                                                                            <span className="block text-[9px] text-brand-700 font-semibold">
                                                                                MOQ: {item.min_bulk_qty} units
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {/* Stepper Button */}
                                                                    <div className="h-8 bg-brand-700 text-white rounded-lg flex items-center overflow-hidden select-none">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => updateQuantity(item.id, -1)}
                                                                            className="h-full px-2.5 text-xs font-bold hover:bg-brand-800 active:bg-brand-800 transition cursor-pointer"
                                                                            aria-label="Decrease quantity"
                                                                        >
                                                                            −
                                                                        </button>
                                                                        <DirectQtyInput
                                                                            quantity={item.quantity}
                                                                            min={isRetailer && item.min_bulk_qty > 1 ? item.min_bulk_qty : 1}
                                                                            max={item.stock}
                                                                            onCommit={(delta) => updateQuantity(item.id, delta)}
                                                                            className="w-8 h-full bg-brand-800/40 text-white text-center text-xs font-bold border-x border-brand-500/40 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => updateQuantity(item.id, 1)}
                                                                            className="h-full px-2.5 text-xs font-bold hover:bg-brand-800 active:bg-brand-800 transition cursor-pointer"
                                                                            aria-label="Increase quantity"
                                                                        >
                                                                            +
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>

                                            {/* Bill Details */}
                                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                                                <h3 className="font-semibold text-slate-900 mb-2.5 text-xs uppercase tracking-wider text-slate-400">
                                                    Bill Details
                                                </h3>
                                                <div className="space-y-2 text-xs text-slate-600">
                                                    <div className="flex justify-between">
                                                        <span>Items total</span>
                                                        <span className="font-semibold text-slate-900 tabular-nums">₹{formatMoney(subtotal)}</span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <div className="flex items-center gap-1">
                                                            <span>Delivery charge</span>
                                                            {deliveryCharge === 0 && (
                                                                <span className="text-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold px-1.5 py-0.5 rounded">
                                                                    FREE
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="font-semibold text-slate-900 tabular-nums">
                                                            {deliveryCharge === 0 ? 'FREE' : `₹${formatMoney(deliveryCharge)}`}
                                                        </span>
                                                    </div>
                                                    <div className="pt-2.5 flex justify-between text-sm font-bold text-slate-900 border-t border-slate-100 mt-2">
                                                        <span>Grand total</span>
                                                        <span className="tabular-nums">₹{formatMoney(grandTotal)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Policy */}
                                            <div className="bg-white border border-slate-200 p-3 rounded-xl text-[11px] text-slate-500 leading-relaxed">
                                                Orders cannot be cancelled once packed for dispatch. In case of unexpected delays, a replacement or refund will be issued.
                                            </div>
                                        </>
                                    )}
                                </div>

                                {items.length > 0 && (
                                    /* Footer Action */
                                    <div className="border-t border-slate-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
                                        {auth?.user?.is_retailer && !auth?.user?.is_kyc_approved && (
                                            <div className="mb-2.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] leading-tight flex items-center justify-between">
                                                <span>⚠️ Retailer KYC pending — order placement is locked until approved.</span>
                                                <Link
                                                    href="/apply-to-retailer"
                                                    onClick={closeCart}
                                                    className="font-bold underline text-brand-700 ml-1.5 shrink-0"
                                                >
                                                    KYC &rarr;
                                                </Link>
                                            </div>
                                        )}
                                        <Link
                                            href={auth?.user ? '/checkout' : '/login'}
                                            onClick={closeCart}
                                            className="w-full flex items-center justify-between rounded-lg bg-brand-700 px-4 py-3 text-white hover:bg-brand-800 transition group"
                                        >
                                            <div className="flex flex-col items-start pl-1">
                                                <span className="font-bold text-base leading-none tabular-nums">
                                                    ₹{formatMoney(grandTotal)}
                                                </span>
                                                <span className="text-[9px] uppercase font-semibold text-brand-200 mt-0.5">
                                                    Total to Pay
                                                </span>
                                            </div>
                                            <div className="flex items-center font-semibold text-sm pr-1">
                                                {auth?.user ? 'Proceed to Checkout' : 'Login to Proceed'}
                                                <svg
                                                    className="w-4 h-4 ml-1.5 group-hover:translate-x-0.5 transition"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
                                                </svg>
                                            </div>
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
