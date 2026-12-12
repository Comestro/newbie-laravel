import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';
import { ShoppingBag, ArrowRight } from 'lucide-react';

export default function BottomCartButton() {
    const { url } = usePage();
    const { itemCount, subtotal, openCart, isCartOpen } = useCart();
    const [isBottomNavVisible, setIsBottomNavVisible] = useState(true);
    const lastScrollY = useRef(0);

    useEffect(() => {
        const handleScroll = () => {
            const currentY = window.scrollY || 0;
            if (currentY <= 20) {
                setIsBottomNavVisible(true);
                lastScrollY.current = currentY;
                return;
            }

            const delta = currentY - lastScrollY.current;
            if (Math.abs(delta) < 8) return;

            setIsBottomNavVisible(delta < 0);
            lastScrollY.current = currentY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const hiddenPrefixes = [
        '/checkout',
        '/retailer/kyc',
        '/apply-to-retailer',
        '/loyalty',
        '/profile',
        '/retailer/profile',
    ];
    const isHiddenRoute = hiddenPrefixes.some((prefix) => url.startsWith(prefix));

    if (!itemCount || itemCount <= 0 || isCartOpen || isHiddenRoute) {
        return null;
    }

    return (
        <div
            className={`fixed md:bottom-6 left-1/2 -translate-x-1/2 z-40 transition-all duration-300 ${
                isBottomNavVisible ? 'bottom-20' : 'bottom-4'
            }`}
        >
            <button
                type="button"
                onClick={openCart}
                className="flex items-center gap-3 sm:gap-4 bg-[#14532D] hover:bg-[#0D351D] active:scale-95 text-white pl-3.5 pr-4 py-2 sm:pl-4 sm:pr-5 sm:py-2.5 rounded-full shadow-2xl shadow-emerald-950/35 transition-all duration-200 cursor-pointer border border-amber-200/30 backdrop-blur-xs whitespace-nowrap group"
                aria-label={`View Cart: ${itemCount} items, total ₹${subtotal}`}
            >
                <div className="flex items-center gap-2 sm:gap-2.5">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-300/20 text-amber-200 flex items-center justify-center shrink-0">
                        <ShoppingBag className="w-4 h-4 transition-transform group-hover:scale-110" />
                    </div>
                    <div className="text-left">
                        <div className="text-[11px] sm:text-xs font-bold leading-tight">
                            {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
                        </div>
                        <div className="text-[10px] sm:text-[11px] font-semibold text-amber-200 leading-tight tabular-nums">
                            ₹{Number(subtotal).toLocaleString()}
                        </div>
                    </div>
                </div>

                <div className="h-4 w-px bg-emerald-200/25 shrink-0" />

                <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-100">
                    <span>View Cart</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
            </button>
        </div>
    );
}
