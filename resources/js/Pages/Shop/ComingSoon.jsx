import React, { useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { Clock, Mail, MapPin, Phone, ShieldCheck, Sparkles, Truck } from 'lucide-react';

// Set your launch date & time here (YYYY-MM-DDTHH:mm:ss+05:30)
const LAUNCH_AT = new Date('2026-12-22T06:00:00+05:30').getTime();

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
        <div className="min-h-screen bg-[#f7f6f9] text-slate-800 flex flex-col justify-between px-4 py-8 sm:py-12">
            <Head title={`Launching Soon - ${storeName}`} />

            <div className="max-w-3xl w-full mx-auto my-auto">
                <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 text-center">
                    <div className="flex justify-center mb-6">
                        <img src="/logo.png" alt={storeName} width="160" height="36" className="h-9 w-auto" />
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-brand-50 border border-brand-200 text-brand-800 text-xs font-semibold mb-4">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{launched ? 'We Are Live!' : 'Launching Soon'}</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                        B2B Wholesale Portal Launching Soon
                    </h1>
                    <p className="text-sm text-slate-500 max-w-xl mx-auto mt-3 leading-relaxed">
                        {storeName} is preparing direct wholesale ordering for registered retailers and sellers.
                    </p>

                    {/* Countdown Timer */}
                    {!launched ? (
                        <div className="grid grid-cols-4 gap-2.5 sm:gap-3 max-w-lg mx-auto mt-8">
                            {[
                                { label: 'Days', value: pad(timeLeft.days) },
                                { label: 'Hours', value: pad(timeLeft.hours) },
                                { label: 'Minutes', value: pad(timeLeft.minutes) },
                                { label: 'Seconds', value: pad(timeLeft.seconds) },
                            ].map((unit) => (
                                <div
                                    key={unit.label}
                                    className="rounded-xl bg-brand-700 text-white py-4 px-2"
                                >
                                    <p className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                                        {unit.value}
                                    </p>
                                    <p className="text-[10px] sm:text-xs font-medium uppercase tracking-wider text-brand-100 mt-1">
                                        {unit.label}
                                    </p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="mt-8">
                            <Link
                                href="/"
                                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold transition"
                            >
                                Enter Portal →
                            </Link>
                        </div>
                    )}

                    {/* Highlights */}
                    <div className="flex flex-wrap items-center justify-center gap-2.5 mt-8 pt-6 border-t border-slate-100">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-50 text-brand-700 text-xs font-semibold">
                            <Sparkles className="w-3.5 h-3.5" />
                            Fresh Daily Dairy
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Retail &amp; Wholesale
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                            <Truck className="w-3.5 h-3.5" />
                            Fast Doorstep Delivery
                        </span>
                    </div>

                    {/* Contact Info */}
                    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500">
                        <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-brand-700 transition">
                            <Phone className="w-3.5 h-3.5 text-brand-700" />
                            <span>{storePhone}</span>
                        </a>
                        <a href={`mailto:${storeEmail}`} className="inline-flex items-center gap-1.5 hover:text-brand-700 transition">
                            <Mail className="w-3.5 h-3.5 text-brand-700" />
                            <span>{storeEmail}</span>
                        </a>
                        <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-brand-700" />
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
