import React, { useEffect, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';
import GoogleSignInButton from '../../Components/Auth/GoogleSignInButton';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, RefreshCw, ShieldCheck, ShoppingBag, Store, User, UserPlus } from 'lucide-react';

export default function Register({ initialStep = 'details', initialEmail = '', resendAfter = 0 }) {
    const [step, setStep] = useState(initialStep);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [resending, setResending] = useState(false);
    const [resendSeconds, setResendSeconds] = useState(Number(resendAfter) || 0);

    useEffect(() => {
        setStep(initialStep);
    }, [initialStep]);

    useEffect(() => {
        setResendSeconds(Number(resendAfter) || 0);
    }, [resendAfter]);

    useEffect(() => {
        if (step !== 'otp' || resendSeconds <= 0) {
            return undefined;
        }
        const timer = setInterval(() => {
            setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [step, resendSeconds]);

    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        shop_name: '',
        role: 'USER',
        password: '',
        password_confirmation: '',
    });

    const otpForm = useForm({
        otp: '',
    });

    const handleSendOtp = (e) => {
        e.preventDefault();
        post('/register/send-otp', {
            preserveScroll: true,
            onSuccess: () => {
                otpForm.reset();
                setResendSeconds(60);
                setStep('otp');
            },
        });
    };

    const handleVerifyOtp = (e) => {
        e.preventDefault();
        otpForm.post('/register/verify-otp', { preserveScroll: true });
    };

    const handleResendOtp = () => {
        if (resendSeconds > 0 || resending) {
            return;
        }
        setResending(true);
        router.post('/register/resend-otp', {}, {
            preserveScroll: true,
            onSuccess: () => setResendSeconds(60),
            onFinish: () => setResending(false),
        });
    };

    const handleBackToDetails = () => {
        router.post('/register/back', {}, {
            preserveScroll: true,
            onSuccess: () => setStep('details'),
        });
    };

    return (
        <GuestLayout
            title={step === 'otp' ? 'Verify Your Email' : 'Create Account'}
            description={step === 'otp' ? 'Enter the 6-digit OTP sent to your email to create your account' : 'Join Newbie to order fresh milk and groceries'}
        >
            <Head title="Sign Up - Newbie Service" />

            {step === 'otp' ? (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-[#EDF5F0] border border-[#D5E8DC] text-xs text-stone-900 space-y-1">
                        <div className="flex items-center gap-2 font-bold text-[#14532D]">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>Email Verification Required</span>
                        </div>
                        <p className="text-[11px] text-stone-700 leading-relaxed">
                            We sent a 6-digit OTP to <span className="font-bold">{initialEmail || data.email}</span>. Enter it below to complete your registration.
                        </p>
                    </div>

                    <div>
                        <label className="text-xs font-semibold text-stone-700">6-Digit OTP</label>
                        <div className="relative mt-1">
                            <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={otpForm.data.otp}
                                onChange={(e) => otpForm.setData('otp', e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="123456"
                                className="w-full text-center tracking-[0.4em] font-mono text-base font-bold pl-9 pr-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                                required
                                autoFocus
                            />
                            <KeyRound className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                        </div>
                        {otpForm.errors.otp && <p className="text-xs text-rose-600 mt-1">{otpForm.errors.otp}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={otpForm.processing}
                        className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold rounded-xl text-sm shadow-xs flex items-center justify-center gap-2 transition duration-150 disabled:opacity-50 cursor-pointer"
                    >
                        <UserPlus className="w-4 h-4" />
                        <span>{otpForm.processing ? 'Verifying...' : 'Verify & Create Account'}</span>
                    </button>

                    <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                            type="button"
                            onClick={handleBackToDetails}
                            className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900 font-semibold cursor-pointer"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Edit Details</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleResendOtp}
                            disabled={resending || resendSeconds > 0}
                            className="inline-flex items-center gap-1 text-[#14532D] hover:text-[#0D351D] font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                            <span>
                                {resending
                                    ? 'Sending...'
                                    : resendSeconds > 0
                                        ? `Resend OTP in ${resendSeconds}s`
                                        : 'Resend OTP'}
                            </span>
                        </button>
                    </div>
                </form>
            ) : (
            <form onSubmit={handleSendOtp} className="space-y-4">
                {/* Account Type Selection */}
                <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1.5">Account Type</label>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setData('role', 'USER')}
                            className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition cursor-pointer ${
                                data.role === 'USER'
                                    ? 'border-[#14532D] bg-[#EDF5F0] text-stone-900 ring-1 ring-[#14532D]'
                                    : 'border-[#E6DFD3] bg-[#FAF7F2] hover:border-stone-400 text-stone-600'
                            }`}
                        >
                            <ShoppingBag className={`w-4 h-4 mt-0.5 shrink-0 ${data.role === 'USER' ? 'text-[#14532D]' : 'text-stone-400'}`} />
                            <div>
                                <p className="text-xs font-bold leading-tight">Customer</p>
                                <p className="text-[10px] text-stone-500 mt-0.5">Personal shopping</p>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setData('role', 'RETAILER')}
                            className={`p-2.5 rounded-xl border text-left flex items-start gap-2.5 transition cursor-pointer ${
                                data.role === 'RETAILER'
                                    ? 'border-[#14532D] bg-[#EDF5F0] text-stone-900 ring-1 ring-[#14532D]'
                                    : 'border-[#E6DFD3] bg-[#FAF7F2] hover:border-stone-400 text-stone-600'
                            }`}
                        >
                            <Store className={`w-4 h-4 mt-0.5 shrink-0 ${data.role === 'RETAILER' ? 'text-[#14532D]' : 'text-stone-400'}`} />
                            <div>
                                <p className="text-xs font-bold leading-tight">Retailer</p>
                                <p className="text-[10px] text-stone-500 mt-0.5">Wholesale &amp; store pricing</p>
                            </div>
                        </button>
                    </div>
                    {data.role === 'RETAILER' && (
                        <p className="text-[11px] text-[#14532D] bg-[#EDF5F0] border border-[#D5E8DC] p-2.5 rounded-xl mt-2 font-medium">
                            Retailer accounts can browse wholesale catalog. KYC verification is required to place orders.
                        </p>
                    )}
                </div>

                <div>
                    <label className="text-xs font-semibold text-stone-700">Full Name</label>
                    <div className="relative mt-1">
                        <input
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="John Doe"
                            className="w-full text-sm pl-9 pr-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                            required
                            autoFocus
                        />
                        <User className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                    </div>
                    {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
                </div>

                {data.role === 'RETAILER' && (
                    <div>
                        <label className="text-xs font-semibold text-stone-700">
                            Shop / Business Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative mt-1">
                            <input
                                type="text"
                                value={data.shop_name}
                                onChange={(e) => setData('shop_name', e.target.value)}
                                placeholder="e.g. Sharma Grocery & Provision Store"
                                className="w-full text-sm pl-9 pr-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                                required={data.role === 'RETAILER'}
                            />
                            <Store className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                        </div>
                        {errors.shop_name && <p className="text-xs text-rose-600 mt-1">{errors.shop_name}</p>}
                    </div>
                )}

                <div>
                    <label className="text-xs font-semibold text-stone-700">Email Address</label>
                    <div className="relative mt-1">
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="name@example.com"
                            className="w-full text-sm pl-9 pr-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                            required
                        />
                        <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                    </div>
                    {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                </div>

                <div>
                    <label className="text-xs font-semibold text-stone-700">Password</label>
                    <div className="relative mt-1">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="••••••••"
                            className="w-full text-sm pl-9 pr-10 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                            required
                        />
                        <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                        <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                    {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password}</p>}
                </div>

                <div>
                    <label className="text-xs font-semibold text-stone-700">Confirm Password</label>
                    <div className="relative mt-1">
                        <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            placeholder="••••••••"
                            className="w-full text-sm pl-9 pr-10 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                            required
                        />
                        <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                        <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-700 transition cursor-pointer"
                        >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold rounded-xl text-sm shadow-xs flex items-center justify-center gap-2 transition duration-150 disabled:opacity-50 mt-2 cursor-pointer"
                >
                    <Mail className="w-4 h-4" />
                    <span>{processing ? 'Sending OTP...' : 'Continue & Verify Email'}</span>
                </button>

                <GoogleSignInButton label="Sign up with Google" />

                <p className="text-center text-xs text-stone-500 pt-3">
                    Already registered?{' '}
                    <Link href="/login" className="font-bold text-[#14532D] hover:text-[#0D351D]">
                        Sign In
                    </Link>
                </p>
            </form>
            )}
        </GuestLayout>
    );
}
