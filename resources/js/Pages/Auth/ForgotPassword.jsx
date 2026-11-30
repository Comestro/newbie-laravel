import React, { useEffect, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, Send, ShieldCheck } from 'lucide-react';

export default function ForgotPassword({ initialStep = 'email', initialEmail = '' }) {
    const [step, setStep] = useState(initialStep);
    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => {
        setStep(initialStep || 'email');
    }, [initialStep]);

    const emailForm = useForm({
        email: initialEmail || '',
    });

    const otpForm = useForm({
        email: initialEmail || '',
        otp: '',
    });

    const resetForm = useForm({
        email: initialEmail || '',
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        if (initialEmail) {
            emailForm.setData('email', initialEmail);
            otpForm.setData('email', initialEmail);
            resetForm.setData('email', initialEmail);
        }
    }, [initialEmail]);

    const handleSendOtp = (e) => {
        e.preventDefault();
        emailForm.post('/forgot-password/send-otp', {
            preserveScroll: true,
            onSuccess: () => {
                otpForm.setData({ email: emailForm.data.email, otp: '' });
                resetForm.setData('email', emailForm.data.email);
                setStep('otp');
            },
        });
    };

    const handleResendOtp = () => {
        emailForm.post('/forgot-password/send-otp', {
            preserveScroll: true,
        });
    };

    const handleVerifyOtp = (e) => {
        e.preventDefault();
        otpForm.post('/forgot-password/verify-otp', {
            preserveScroll: true,
            onSuccess: () => {
                resetForm.setData('email', otpForm.data.email);
                setStep('reset');
            },
        });
    };

    const handleResetPassword = (e) => {
        e.preventDefault();
        resetForm.post('/forgot-password/reset', {
            preserveScroll: true,
        });
    };

    const currentStepNumber = step === 'email' ? 1 : step === 'otp' ? 2 : 3;

    const descriptions = {
        email: 'Enter your registered email address to receive a 6-digit OTP',
        otp: 'Enter the 6-digit verification code sent to your email',
        reset: 'Create a strong new password for your account',
    };

    return (
        <GuestLayout title="Forgot Password" description={descriptions[step]}>
            <Head title="Forgot Password - Newbie Service" />

            {/* 3-Step Indicator */}
            <div className="flex items-center justify-between mb-6 px-2">
                {[
                    { num: 1, label: 'Email' },
                    { num: 2, label: 'Verify OTP' },
                    { num: 3, label: 'New Password' },
                ].map((item, idx) => {
                    const active = currentStepNumber === item.num;
                    const completed = currentStepNumber > item.num;
                    return (
                        <React.Fragment key={item.num}>
                            <div className="flex flex-col items-center gap-1">
                                <div
                                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center transition ${
                                        completed
                                            ? 'bg-emerald-600 text-white'
                                            : active
                                            ? 'bg-purple-600 text-white'
                                            : 'bg-slate-100 text-slate-400'
                                    }`}
                                >
                                    {completed ? <CheckCircle2 className="w-4 h-4" /> : item.num}
                                </div>
                                <span
                                    className={`text-[10px] font-semibold ${
                                        active ? 'text-purple-700' : completed ? 'text-emerald-700' : 'text-slate-400'
                                    }`}
                                >
                                    {item.label}
                                </span>
                            </div>
                            {idx < 2 && (
                                <div
                                    className={`flex-1 h-0.5 mx-2 mb-4 rounded ${
                                        currentStepNumber > item.num ? 'bg-emerald-500' : 'bg-slate-200'
                                    }`}
                                />
                            )}
                        </React.Fragment>
                    );
                })}
            </div>

            {/* Step 1: Enter Email */}
            {step === 'email' && (
                <form onSubmit={handleSendOtp} className="space-y-4">
                    <div>
                        <label className="text-xs font-semibold text-slate-700">Email Address</label>
                        <div className="relative mt-1">
                            <input
                                type="email"
                                value={emailForm.data.email}
                                onChange={(e) => emailForm.setData('email', e.target.value)}
                                placeholder="name@example.com"
                                className="w-full text-sm pl-9 pr-4 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition"
                                autoFocus
                            />
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        </div>
                        {emailForm.errors.email && <p className="text-xs text-rose-600 mt-1">{emailForm.errors.email}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={emailForm.processing}
                        className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl text-sm shadow-xs flex items-center justify-center gap-2 transition duration-150 disabled:opacity-50 cursor-pointer"
                    >
                        <Send className="w-4 h-4" />
                        <span>{emailForm.processing ? 'Sending OTP...' : 'Send OTP'}</span>
                    </button>
                </form>
            )}

            {/* Step 2: Enter & Verify OTP */}
            {step === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-100 flex items-center justify-between gap-2 text-xs">
                        <span className="text-purple-900 truncate">
                            OTP sent to <strong>{otpForm.data.email}</strong>
                        </span>
                        <button
                            type="button"
                            onClick={() => setStep('email')}
                            className="shrink-0 font-bold text-purple-700 hover:underline cursor-pointer"
                        >
                            Change
                        </button>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-slate-700">Enter 6-Digit OTP</label>
                        <div className="relative mt-1">
                            <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={otpForm.data.otp}
                                onChange={(e) => otpForm.setData('otp', e.target.value.replace(/\D/g, ''))}
                                placeholder="000000"
                                className="w-full text-center font-mono tracking-[0.4em] text-base font-bold pl-9 pr-4 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition"
                                autoFocus
                            />
                            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        </div>
                        {otpForm.errors.otp && <p className="text-xs text-rose-600 mt-1">{otpForm.errors.otp}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={otpForm.processing || otpForm.data.otp.length !== 6}
                        className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl text-sm shadow-xs flex items-center justify-center gap-2 transition duration-150 disabled:opacity-50 cursor-pointer"
                    >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{otpForm.processing ? 'Verifying...' : 'Verify OTP'}</span>
                    </button>

                    <div className="text-center">
                        <button
                            type="button"
                            disabled={emailForm.processing}
                            onClick={handleResendOtp}
                            className="text-xs font-semibold text-purple-600 hover:text-purple-700 hover:underline disabled:opacity-50 cursor-pointer"
                        >
                            {emailForm.processing ? 'Resending...' : "Didn't receive OTP? Resend"}
                        </button>
                    </div>
                </form>
            )}

            {/* Step 3: Enter New Password */}
            {step === 'reset' && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                    <div>
                        <label className="text-xs font-semibold text-slate-700">New Password</label>
                        <div className="relative mt-1">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={resetForm.data.password}
                                onChange={(e) => resetForm.setData('password', e.target.value)}
                                placeholder="Min 8 characters"
                                className="w-full text-sm pl-9 pr-10 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition"
                                autoFocus
                            />
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                        {resetForm.errors.password && <p className="text-xs text-rose-600 mt-1">{resetForm.errors.password}</p>}
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-slate-700">Confirm New Password</label>
                        <div className="relative mt-1">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={resetForm.data.password_confirmation}
                                onChange={(e) => resetForm.setData('password_confirmation', e.target.value)}
                                placeholder="Re-enter new password"
                                className="w-full text-sm pl-9 pr-4 py-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 focus:bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition"
                            />
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        </div>
                        {resetForm.errors.email && <p className="text-xs text-rose-600 mt-1">{resetForm.errors.email}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={resetForm.processing}
                        className="w-full py-2.5 px-4 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl text-sm shadow-xs flex items-center justify-center gap-2 transition duration-150 disabled:opacity-50 cursor-pointer"
                    >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{resetForm.processing ? 'Updating Password...' : 'Reset Password'}</span>
                    </button>
                </form>
            )}

            <div className="text-center pt-4">
                <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-purple-600">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                </Link>
            </div>
        </GuestLayout>
    );
}
