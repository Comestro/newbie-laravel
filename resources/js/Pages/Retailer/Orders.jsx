import React from 'react';
import { Head, Link } from '@inertiajs/react';
import RetailerLayout from '../../Layouts/RetailerLayout';
import OrderList from '../../Components/Portal/OrderList';
import { Zap } from 'lucide-react';

export default function Orders({ orders = [] }) {
    return (
        <RetailerLayout
            title="Wholesale Orders"
            subtitle="Track and manage all your bulk inventory purchases"
            action={
                <Link
                    href="/retailer/quick-order"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition"
                >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Quick Order</span>
                </Link>
            }
        >
            <Head title="Wholesale Orders - Newbie Service" />
            <OrderList orders={orders} isRetailer={true} />
        </RetailerLayout>
    );
}

