import React from 'react';
import { CartProvider } from '../Context/CartContext';
import Navbar from '../Components/Navbar';
import Footer from '../Components/Footer';
import CartDrawer from '../Components/CartDrawer';
import BottomCartButton from '../Components/BottomCartButton';
import MobileBottomNav from '../Components/MobileBottomNav';
import WhatsAppFloat from '../Components/WhatsAppFloat';
import FlashMessages from '../Components/FlashMessages';
import NewYearPopup from '../Components/NewYearPopup';

export default function ShopLayout({ children }) {
    return (
        <CartProvider>
            <div className="min-h-screen flex flex-col bg-[#f7f6f9] text-slate-900 font-sans selection:bg-brand-100 selection:text-brand-800">
                <FlashMessages />
                <NewYearPopup />
                <Navbar />
                <CartDrawer />
                <BottomCartButton />
                <main className="flex-1">
                    {children}
                </main>
                <Footer />
                <WhatsAppFloat />
                <MobileBottomNav />
            </div>
        </CartProvider>
    );
}
