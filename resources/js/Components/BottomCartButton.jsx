import React from 'react';
import { usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export default function BottomCartButton() {
    const { url } = usePage();
    const { itemCount, subtotal, openCart, isCartOpen } = useCart();

    const hiddenPrefixes = [
        '/checkout',
        '/retailer/kyc',
        '/apply-to-retailer',
        '/loyalty',
        '/profile',
        '/retailer/profile',
    ];
    const isHiddenRoute = hiddenPrefixes.some((prefix) => url.startsWith(prefix));

    const formatMoney = (value) => {
        const num = Number(value || 0);
        return Number.isInteger(num)
            ? num.toLocaleString('en-IN')
            : num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // Hide if no items, drawer already open, or on excluded pages
    if (!itemCount || itemCount <= 0 || isCartOpen || isHiddenRoute) {
        return null;
    }

    return (
        <div
            className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-3 right-3 md:left-1/2 md:right-auto md:-translate-x-1/2 z-40"
        >
            <button
                type="button"
                onClick={openCart}
                className="w-full md:w-auto flex items-center justify-between md:justify-center gap-3 bg-brand-700 hover:bg-brand-800 active:bg-brand-800 text-white px-4 py-2.5 rounded-xl md:rounded-lg transition cursor-pointer border border-brand-800 whitespace-nowrap select-none"
                aria-label={`View Order Cart: ${itemCount} items, total ₹${formatMoney(subtotal)}`}
            >
                <div className="flex items-center gap-2.5">
                    <ShoppingBag className="w-4 h-4 text-white shrink-0" />
                    <div className="text-left">
                        <div className="text-xs font-bold leading-tight">
                            {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
                        </div>
                        <div className="text-[11px] font-medium text-brand-100 leading-tight tabular-nums">
                            ₹{formatMoney(subtotal)}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide pl-3 border-l border-brand-500/60">
                    <span>View Order</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                </div>
            </button>
        </div>
    );
}

