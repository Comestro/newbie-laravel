import React from 'react';
import { Head, usePage } from '@inertiajs/react';
import CustomerLayout from '../../Layouts/CustomerLayout';
import RetailerLayout from '../../Layouts/RetailerLayout';
import OrderDetail from '../../Components/Portal/OrderDetail';

export default function OrderShow({ order }) {
    const { auth } = usePage().props;
    const isRetailer = Boolean(auth?.user?.is_retailer);
    const Layout = isRetailer ? RetailerLayout : CustomerLayout;

    return (
        <Layout
            title={`Order #${order.order_number}`}
            subtitle="Detailed view of your order and item invoice"
        >
            <Head title={`Order #${order.order_number} - Newbie Service`} />
            <OrderDetail order={order} backUrl={isRetailer ? '/retailer/orders' : '/my-orders'} />
        </Layout>
    );
}

