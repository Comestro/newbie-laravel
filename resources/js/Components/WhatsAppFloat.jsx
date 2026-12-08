import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { useCart } from '../Context/CartContext';

export default function WhatsAppFloat() {
    const { businessConfig = {} } = usePage().props;
    const { isCartOpen } = useCart();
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

    if (isCartOpen) {
        return null;
    }

    const rawPhone = businessConfig?.store_phone || '+91 99733 86688';
    const digits = rawPhone.replace(/\D/g, '');
    const whatsappNumber = digits.length === 10 ? `91${digits}` : digits;

    if (!whatsappNumber) {
        return null;
    }

    const storeName = businessConfig?.store_name || 'Newbie Service';
    const prefilledText = encodeURIComponent(`Hi ${storeName}, I would like to know about your products and delivery in Purnea.`);

    return (
        <a
            href={`https://wa.me/${whatsappNumber}?text=${prefilledText}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with us on WhatsApp"
            title="Chat on WhatsApp"
            className={`fixed right-4 md:right-6 md:bottom-6 z-40 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#25D366] to-[#1ebe57] text-white ring-2 ring-white/90 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 ${
                isBottomNavVisible ? 'bottom-20' : 'bottom-4'
            }`}
        >
            <svg
                viewBox="0 0 24 24"
                className="w-7 h-7 sm:w-8 sm:h-8 fill-current"
                aria-hidden="true"
            >
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.18 8.18 0 01-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.24-8.24 8.24zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.57.12.16 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.53.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29z" />
            </svg>
        </a>
    );
}

