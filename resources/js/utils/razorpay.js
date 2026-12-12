import axios from 'axios';
import { router } from '@inertiajs/react';
import toast from 'react-hot-toast';

export function loadRazorpayScript() {
    if (window.Razorpay) return Promise.resolve(true);

    return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => resolve(true);
        script.onerror = () => resolve(false);
        document.body.appendChild(script);
    });
}

export async function openRazorpayCheckout({
    orderData,
    description,
    prefill = {},
    onSuccess,
    onFailure,
    onDismiss,
}) {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
        onFailure?.('Unable to load Razorpay SDK. Check your internet connection.');
        return;
    }

    const rzp = new window.Razorpay({
        key: orderData.key,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Newbie Service',
        description,
        order_id: orderData.order_id,
        prefill,
        theme: { color: '#9333ea' },
        modal: {
            ondismiss: () => onDismiss?.(),
        },
        handler: (response) => onSuccess(response),
    });

    rzp.on('payment.failed', (res) => {
        onFailure?.(res?.error?.description || 'Payment failed. Please try again.');
    });

    rzp.open();
}

export async function startMembershipCheckout({ user = {}, setLoading }) {
    setLoading(true);
    try {
        const { data: orderData } = await axios.post('/loyalty/membership/razorpay-order');
        if (orderData.activated) {
            router.reload({
                preserveScroll: true,
                onFinish: () => setLoading(false),
            });
            return;
        }

        await openRazorpayCheckout({
            orderData,
            description: 'Membership Plan Activation',
            prefill: {
                name: user.name || '',
                email: user.email || '',
                contact: user.phone || '',
            },
            onDismiss: () => setLoading(false),
            onFailure: (msg) => {
                toast.error(msg);
                setLoading(false);
            },
            onSuccess: (response) => {
                router.post('/loyalty/membership/verify', response, {
                    preserveScroll: true,
                    onFinish: () => setLoading(false),
                });
            },
        });
    } catch (err) {
        toast.error(err?.response?.data?.message || 'Unable to start membership payment.');
        setLoading(false);
    }
}

