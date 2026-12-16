import React, { useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { Clock, Mail, MapPin, Phone, ShieldCheck, Sparkles, Truck } from 'lucide-react';

// Set your launch date & time here (YYYY-MM-DDTHH:mm:ss+05:30)
const LAUNCH_AT = new Date('2026-12-18T13:40:00+05:30').getTime();

function getTimeLeft() {
    const diff = Math.max(0, LAUNCH_AT - Date.now());
    return {
        total: diff,
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
    };
}

export default function ComingSoon() {
    const { businessConfig = {} } = usePage().props;
    const [timeLeft, setTimeLeft] = useState(getTimeLeft);

    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(getTimeLeft());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    const storeName = businessConfig?.store_name || 'Newbie Service';
    const storePhone = businessConfig?.store_phone || '+91 99733 86688';
    const storeEmail = businessConfig?.store_email || 'newbie.purnea@gmail.com';
    const storeAddress = businessConfig?.store_address || 'Sipahi Tola, Madhubani Road, Purnea';

    const pad = (val) => String(val).padStart(2, '0');
    const launched = timeLeft.total <= 0;

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-purple-50/40 to-indigo-50/50 text-slate-800 flex flex-col justify-between px-4 py-8 sm:py-12">
            <Head title={`Launching Soon - ${storeName}`} />

            <div className="max-w-3xl w-full mx-auto my-auto">
                <div className="bg-white/95 backdrop-blur rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-10 text-center">
                    <div className="flex justify-center mb-6">
                        <img src="/logo.png" alt={storeName} width="160" height="36" className="h-9 w-auto" />
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-purple-50 border border-purple-100 text-purple-700 text-xs font-bold mb-4">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{launched ? 'We Are Live!' : 'Launching Soon'}</span>
                    </div>

                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                        Something Fresh is Coming Soon
                    </h1>
                    <p className="text-sm sm:text-base text-slate-500 max-w-xl mx-auto mt-3 leading-relaxed">
                        {storeName} is preparing to deliver fresh dairy, milk, paneer, and daily essentials right to your doorstep &amp; retail shop.
                    </p>

                    {/* Countdown Timer */}
                    {!launched ? (
                        <div className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-lg mx-auto mt-8">
                            {[
                                { label: 'Days', value: pad(timeLeft.days) },
                                { label: 'Hours', value: pad(timeLeft.hours) },
                                { label: 'Minutes', value: pad(timeLeft.minutes) },
                                { label: 'Seconds', value: pad(timeLeft.seconds) },
                            ].map((unit) => (
                                <div
                                    key={unit.label}
                                    className="rounded-2xl bg-gradient-to-b from-purple-600 to-indigo-700 text-white py-4 px-2 shadow-xs"
                                >
                                    <p className="text-2xl sm:text-4xl font-black tabular-nums tracking-tight">
                                        {unit.value}
                                    </p>
                                    <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-purple-100 mt-1">
                                        {unit.label}
                                    </p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="mt-8">
                            <Link
                                href="/"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold shadow-xs transition"
                            >
                                Enter Store →
                            </Link>
                        </div>
                    )}

                    {/* Highlights */}
                    <div className="flex flex-wrap items-center justify-center gap-2.5 mt-8 pt-6 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold">
                            <Sparkles className="w-3.5 h-3.5" />
                            Fresh Daily Dairy
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Retail &amp; Wholesale
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                            <Truck className="w-3.5 h-3.5" />
                            Fast Doorstep Delivery
                        </span>
                    </div>

                    {/* Contact Info */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
                        <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-purple-600 transition">
                            <Phone className="w-3.5 h-3.5 text-purple-600" />
                            <span>{storePhone}</span>
                        </a>
                        <a href={`mailto:${storeEmail}`} className="inline-flex items-center gap-1.5 hover:text-purple-600 transition">
                            <Mail className="w-3.5 h-3.5 text-purple-600" />
                            <span>{storeEmail}</span>
                        </a>
                        <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-purple-600" />
                            <span>{storeAddress}</span>
                        </span>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="max-w-3xl w-full mx-auto mt-6 text-center text-xs text-slate-400 px-2">
                <p>&copy; {new Date().getFullYear()} {storeName}. All rights reserved.</p>
            </div>
        </div>
    );
}
