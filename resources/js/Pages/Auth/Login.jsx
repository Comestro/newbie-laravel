import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import GuestLayout from '../../Layouts/GuestLayout';
import GoogleSignInButton from '../../Components/Auth/GoogleSignInButton';
import { Eye, EyeOff, Mail, Lock, LogIn } from 'lucide-react';

export default function Login() {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <GuestLayout title="Seller Login" description="Sign in to place and track wholesale orders">
            <Head title="Sign In - Newbie Service" />

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="text-xs font-semibold text-slate-700">Email Address</label>
                    <div className="relative mt-1">
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="you@example.com"
                            className="w-full text-sm pl-9 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-700 transition"
                            autoFocus
                        />
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    </div>
                    {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                </div>

                <div>
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-slate-700">Password</label>
                        <Link href="/forgot-password" className="text-xs text-brand-700 hover:text-brand-800 font-semibold">
                            Forgot password?
                        </Link>
                    </div>
                    <div className="relative mt-1">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="••••••••"
                            className="w-full text-sm pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-700 transition"
                        />
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                        >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                    </div>
                    {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password}</p>}
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                    <input
                        type="checkbox"
                        id="remember"
                        checked={data.remember}
                        onChange={(e) => setData('remember', e.target.checked)}
                        className="rounded border-slate-300 accent-brand-700 h-4 w-4"
                    />
                    <label htmlFor="remember" className="text-xs text-slate-600">
                        Remember me for 30 days
                    </label>
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-2.5 px-4 bg-brand-700 hover:bg-brand-800 active:bg-brand-800 text-white font-semibold rounded-lg text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                    <LogIn className="w-4 h-4" />
                    <span>{processing ? 'Signing in...' : 'Sign In'}</span>
                </button>

                <GoogleSignInButton label="Continue with Google" />

                <p className="text-center text-xs text-slate-500 pt-2">
                    Don't have an account?{' '}
                    <Link href="/register" className="font-semibold text-brand-700 hover:text-brand-800">
                        Create an account
                    </Link>
                </p>
            </form>
        </GuestLayout>
    );
}
