import React from 'react';
import { Head, Link } from '@inertiajs/react';
import RetailerLayout from '../../Layouts/RetailerLayout';
import HeaderActionButton from '../../Components/Portal/HeaderActionButton';
import OrderList from '../../Components/Portal/OrderList';
import { Zap } from 'lucide-react';

export default function Orders({ orders = [] }) {
    return (
        <RetailerLayout
            title="Wholesale Orders"
            subtitle="Track and manage all your bulk inventory purchases"
            action={(
                <HeaderActionButton
                    href="/retailer/quick-order"
                    icon={Zap}
                    label="Quick Order"
                    accent="emerald"
                />
            )}
        >
            <Head title="Wholesale Orders - Newbie Service" />
            <OrderList orders={orders} isRetailer={true} />
        </RetailerLayout>
    );
}

