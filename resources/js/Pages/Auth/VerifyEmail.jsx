import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';
import { MailCheck, RefreshCw, LogOut } from 'lucide-react';

export default function VerifyEmail() {
    const { post, processing } = useForm();

    const handleResend = (e) => {
        e.preventDefault();
        post('/email/verification-notification');
    };

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <GuestLayout title="Verify Email" description="Thanks for signing up! Please verify your email address to proceed.">
            <Head title="Verify Email - Newbie Service" />

            <div className="space-y-6 text-center">
                <div className="w-16 h-16 bg-[#EDF5F0] border border-[#D5E8DC] text-[#14532D] rounded-2xl flex items-center justify-center mx-auto">
                    <MailCheck className="w-8 h-8" />
                </div>

                <p className="text-xs text-stone-500 leading-relaxed">
                    Before getting started, please check your inbox for an email verification link.
                    If you didn't receive it, click below and we'll gladly send another.
                </p>

                <div className="space-y-3">
                    <button
                        onClick={handleResend}
                        disabled={processing}
                        className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold rounded-xl text-sm transition flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                        <RefreshCw className="w-4 h-4" />
                        <span>Resend Verification Email</span>
                    </button>

                    <button
                        onClick={handleLogout}
                        className="w-full py-2 text-xs font-semibold text-stone-500 hover:text-rose-600 flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                    </button>
                </div>
            </div>
        </GuestLayout>
    );
}
