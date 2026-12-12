import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';
import DirectQtyInput from './DirectQtyInput';
import { ArrowRight, ShoppingBag, Truck, X } from 'lucide-react';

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

    const freeThreshold = 199;
    const deliveryCharge = subtotal > freeThreshold || subtotal === 0 ? 0 : 25;
    const grandTotal = subtotal + deliveryCharge;
    const remainingForFree = Math.max(0, Math.ceil(freeThreshold - subtotal + 1));
    const freeProgress = Math.min(100, Math.round((subtotal / freeThreshold) * 100));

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
                className="fixed inset-0 bg-stone-950/35 backdrop-blur-[2px] transition-opacity"
            />

            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-10">
                        <div className="pointer-events-auto w-screen sm:max-w-md">
                            <div className="flex h-full flex-col bg-[#FFFDF9] border-l border-[#E6DFD3] shadow-2xl">
                                {/* Header */}
                                <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE9DE] bg-[#FFFDF9]">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-[#EDF5F0] text-[#14532D] flex items-center justify-center">
                                            <ShoppingBag className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h2 className="text-base font-bold text-stone-900 font-display" id="slide-over-title">
                                                My Basket
                                            </h2>
                                            <p className="text-[11px] text-stone-500">
                                                {items.length} {items.length === 1 ? 'item' : 'items'}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={closeCart}
                                        className="rounded-xl p-1.5 text-stone-400 hover:text-stone-700 hover:bg-[#F4EFE6] transition cursor-pointer"
                                        aria-label="Close cart"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Scrollable Content */}
                                <div className="flex-1 overflow-y-auto bg-[#FAF7F2] p-4 space-y-3">
                                    {items.length === 0 ? (
                                        <div className="text-center py-20 px-6 bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3]">
                                            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EDF5F0] text-[#14532D] flex items-center justify-center mb-3">
                                                <ShoppingBag className="w-6 h-6" />
                                            </div>
                                            <h3 className="text-base font-bold text-stone-900 font-display">
                                                Your basket is empty
                                            </h3>
                                            <p className="text-xs text-stone-500 mt-1 mb-5">
                                                Add farm-fresh milk, dahi, paneer, or daily essentials.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={closeCart}
                                                className="px-5 py-2.5 bg-[#14532D] text-white font-semibold rounded-xl text-xs hover:bg-[#0D351D] transition cursor-pointer"
                                            >
                                                Browse Products
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            {/* Free Delivery Progress */}
                                            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-3.5">
                                                <div className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                                                    <Truck className="w-4 h-4 text-[#14532D] shrink-0" />
                                                    {deliveryCharge === 0 ? (
                                                        <span className="text-[#14532D]">You unlocked FREE morning delivery!</span>
                                                    ) : (
                                                        <span>
                                                            Add <strong className="text-[#14532D]">₹{remainingForFree}</strong> more for free delivery
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="mt-2 h-1.5 w-full rounded-full bg-[#F4EFE6] overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-[#14532D] transition-all duration-300"
                                                        style={{ width: `${deliveryCharge === 0 ? 100 : freeProgress}%` }}
                                                    />
                                                </div>
                                            </div>

                                            {/* Items List */}
                                            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-4">
                                                <ul role="list" className="divide-y divide-[#EFE9DE]">
                                                    {items.map((item) => (
                                                        <li key={item.id} className="flex py-3.5 first:pt-0 last:pb-0">
                                                            {/* Image */}
                                                            <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] flex items-center justify-center">
                                                                {item.image_url ? (
                                                                    <img
                                                                        src={item.image_url}
                                                                        alt={item.name}
                                                                        className="h-full w-full object-cover object-center"
                                                                    />
                                                                ) : (
                                                                    <div className="text-xl">🥛</div>
                                                                )}
                                                            </div>

                                                            <div className="ml-3.5 flex flex-1 flex-col justify-between">
                                                                <div className="flex justify-between items-start gap-2">
                                                                    <div>
                                                                        <h3 className="font-ui font-bold text-stone-900 text-xs leading-snug">
                                                                            {item.name ? item.name.split(' - ')[0] : ''}
                                                                        </h3>
                                                                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#F4EFE6] text-stone-600 border border-[#E6DFD3]">
                                                                            {item.unit_size}
                                                                        </span>
                                                                    </div>

                                                                    <div className="text-right tabular-nums">
                                                                        <div className="text-[10px] text-stone-400 line-through">
                                                                            ₹{Math.round(item.price * 1.2)}
                                                                        </div>
                                                                        <div className="font-extrabold text-stone-900 text-xs">
                                                                            ₹{item.price}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[#F4EFE6]">
                                                                    <div>
                                                                        <span className="text-[11px] text-stone-400">Quantity</span>
                                                                        {isRetailer && item.min_bulk_qty > 1 && (
                                                                            <span className="block text-[9px] text-[#14532D] font-semibold">
                                                                                Min bulk: {item.min_bulk_qty} units
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {/* Stepper Button */}
                                                                    <div className="bg-[#14532D] text-white rounded-lg flex items-center overflow-hidden">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => updateQuantity(item.id, -1)}
                                                                            className="px-2 py-0.5 text-xs font-bold hover:bg-[#0D351D] transition cursor-pointer"
                                                                        >
                                                                            -
                                                                        </button>
                                                                        <DirectQtyInput
                                                                            quantity={item.quantity}
                                                                            min={isRetailer && item.min_bulk_qty > 1 ? item.min_bulk_qty : 1}
                                                                            max={item.stock}
                                                                            onCommit={(delta) => updateQuantity(item.id, delta)}
                                                                        />
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => updateQuantity(item.id, 1)}
                                                                            className="px-2 py-0.5 text-xs font-bold hover:bg-[#0D351D] transition cursor-pointer"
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
                                            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-4">
                                                <h3 className="font-ui font-bold mb-2.5 text-xs uppercase tracking-wider text-stone-400">
                                                    Bill Details
                                                </h3>
                                                <div className="space-y-2 text-xs text-stone-600">
                                                    <div className="flex justify-between">
                                                        <span>Items total</span>
                                                        <span className="font-semibold text-stone-900 tabular-nums">₹{subtotal.toLocaleString()}</span>
                                                    </div>
                                                    <div className="flex justify-between">
                                                        <div className="flex items-center gap-1.5">
                                                            <span>Delivery charge</span>
                                                            {deliveryCharge === 0 && (
                                                                <span className="text-[9px] bg-[#EDF5F0] text-[#14532D] font-bold px-1.5 py-0.5 rounded-full border border-[#D5E8DC]">
                                                                    FREE
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="font-semibold text-stone-900 tabular-nums">
                                                            {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
                                                        </span>
                                                    </div>
                                                    <div className="pt-2.5 flex justify-between text-sm font-extrabold text-stone-900 border-t border-[#EFE9DE] mt-2 tabular-nums">
                                                        <span>Grand total</span>
                                                        <span>₹{grandTotal.toLocaleString()}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Policy */}
                                            <div className="bg-[#F4EFE6]/75 border border-[#E6DFD3] p-3 rounded-xl text-[11px] text-stone-500 leading-relaxed">
                                                Orders cannot be cancelled once packed for dispatch. In case of unexpected delays, a replacement or refund will be issued.
                                            </div>
                                            <div className="h-24" />
                                        </>
                                    )}
                                </div>

                                {items.length > 0 && (
                                    <div className="border-t border-[#E6DFD3] bg-[#FFFDF9] px-4 py-3.5 shadow-xs">
                                        {auth?.user?.is_retailer && !auth?.user?.is_kyc_approved && (
                                            <div className="mb-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] leading-tight flex items-center justify-between">
                                                <span>Retailer KYC pending — order placement is locked until approved.</span>
                                                <Link
                                                    href="/apply-to-retailer"
                                                    onClick={closeCart}
                                                    className="font-bold underline text-[#14532D] ml-1.5 shrink-0"
                                                >
                                                    KYC &rarr;
                                                </Link>
                                            </div>
                                        )}
                                        <Link
                                            href={auth?.user ? '/checkout' : '/login'}
                                            onClick={closeCart}
                                            className="w-full flex items-center justify-between rounded-xl bg-[#14532D] px-4 py-3 text-white hover:bg-[#0D351D] transition active:scale-[0.99] group shadow-sm"
                                        >
                                            <div className="flex flex-col items-start pl-1">
                                                <span className="font-extrabold text-base leading-none tabular-nums">
                                                    ₹{grandTotal.toLocaleString()}
                                                </span>
                                                <span className="text-[9px] uppercase font-bold tracking-wider text-amber-200 mt-1">
                                                    Total to Pay
                                                </span>
                                            </div>
                                            <div className="flex items-center font-bold text-sm pr-1">
                                                <span>{auth?.user ? 'Proceed to Checkout' : 'Login to Proceed'}</span>
                                                <ArrowRight className="w-4 h-4 ml-1.5 group-hover:translate-x-0.5 transition" />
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
