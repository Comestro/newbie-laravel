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

    // Hide if no items, drawer already open, or on excluded pages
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
                className="flex items-center gap-2.5 sm:gap-3.5 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white pl-3 pr-3.5 py-1.5 sm:pl-4 sm:pr-5 sm:py-2.5 rounded-full shadow-2xl shadow-purple-900/40 transition-all duration-200 cursor-pointer border border-purple-400/30 backdrop-blur-xs whitespace-nowrap group"
                aria-label={`View Cart: ${itemCount} items, total ₹${subtotal}`}
            >
                <div className="flex items-center gap-2 sm:gap-2.5">
                    <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0 transition-transform group-hover:scale-110" />
                    <div className="text-left">
                        <div className="text-[11px] sm:text-xs font-bold leading-tight">
                            {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
                        </div>
                        <div className="text-[10px] sm:text-[11px] font-semibold text-purple-100 leading-tight">
                            ₹{Number(subtotal).toLocaleString()}
                        </div>
                    </div>
                </div>

                <div className="h-3.5 sm:h-4 w-px bg-purple-400/50 shrink-0" />

                <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider">
                    <span>View Cart</span>
                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
            </button>
        </div>
    );
}

