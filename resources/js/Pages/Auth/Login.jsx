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
        <GuestLayout title="Welcome Back" description="Log in to access your Newbie account">
            <Head title="Sign In - Newbie Service" />

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="text-xs font-semibold text-stone-700">Email Address</label>
                    <div className="relative mt-1">
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="you@example.com"
                            className="w-full text-sm pl-9 pr-4 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
                            autoFocus
                        />
                        <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                    </div>
                    {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                </div>

                <div>
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-stone-700">Password</label>
                        <Link href="/forgot-password" className="text-xs text-[#14532D] hover:text-[#0D351D] font-semibold">
                            Forgot password?
                        </Link>
                    </div>
                    <div className="relative mt-1">
                        <input
                            type={showPassword ? 'text' : 'password'}
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="••••••••"
                            className="w-full text-sm pl-9 pr-10 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 transition"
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

                <div className="flex items-center gap-2 pt-1">
                    <input
                        type="checkbox"
                        id="remember"
                        checked={data.remember}
                        onChange={(e) => setData('remember', e.target.checked)}
                        className="rounded border-stone-300 text-[#14532D] focus:ring-[#14532D] h-4 w-4 accent-[#14532D]"
                    />
                    <label htmlFor="remember" className="text-xs text-stone-600">
                        Remember me for 30 days
                    </label>
                </div>

                <button
                    type="submit"
                    disabled={processing}
                    className="w-full py-2.5 px-4 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold rounded-xl text-sm shadow-xs flex items-center justify-center gap-2 transition duration-150 disabled:opacity-50 cursor-pointer"
                >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In</span>
                </button>

                <GoogleSignInButton label="Continue with Google" />

                <p className="text-center text-xs text-stone-500 pt-3">
                    Don't have an account?{' '}
                    <Link href="/register" className="font-bold text-[#14532D] hover:text-[#0D351D]">
                        Create an account
                    </Link>
                </p>
            </form>
        </GuestLayout>
    );
}
