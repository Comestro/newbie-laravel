import React, { useEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import toast, { Toaster } from 'react-hot-toast';

export default function FlashMessages() {
    const { flash = {} } = usePage().props;
    const lastFlash = useRef({});

    useEffect(() => {
        if (flash.success && flash.success !== lastFlash.current.success) {
            toast.success(flash.success);
            lastFlash.current.success = flash.success;
        }
        if (flash.error && flash.error !== lastFlash.current.error) {
            toast.error(flash.error);
            lastFlash.current.error = flash.error;
        }
    }, [flash]);

    return (
        <Toaster
            position="top-right"
            toastOptions={{
                duration: 3500,
                style: {
                    background: '#FFFFFF',
                    color: '#0F172A',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.08), 0 4px 10px -4px rgb(15 23 42 / 0.05)',
                    borderRadius: '12px',
                    fontSize: '13px',
                    fontWeight: '600',
                    padding: '12px 16px',
                },
                success: {
                    iconTheme: {
                        primary: '#059669',
                        secondary: '#ECFDF5',
                    },
                },
                error: {
                    iconTheme: {
                        primary: '#E11D48',
                        secondary: '#FFF1F2',
                    },
                },
            }}
        />
    );
}

export { toast };
