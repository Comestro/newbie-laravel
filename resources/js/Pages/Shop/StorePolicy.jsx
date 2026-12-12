import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import ShopLayout from '../../Layouts/ShopLayout';
import { ArrowLeft, Lock, Mail, MapPin, Phone, ShieldCheck, Trash2, UserCheck } from 'lucide-react';

export default function PrivacyPolicy() {
    const { businessConfig = {} } = usePage().props;

    const storeName = businessConfig?.store_name || 'Newbie Service';
    const storeAddress = businessConfig?.store_address || 'Sipahi Tola, Madhubani Road, Purnea';
    const storePhone = businessConfig?.store_phone || '+91 99733 86688';
    const storeEmail = businessConfig?.store_email || 'newbie.purnea@gmail.com';
    const storeGstin = businessConfig?.store_gstin || '';

    const sections = [
        {
            title: '1. Information We Collect',
            points: [
                'Account & Profile Details: Your name, email address, phone number, and encrypted login credentials when you register or sign in (including via Google Sign-In).',
                'Delivery & Order Information: Delivery addresses, pincode, order items, invoices, coupon usage, and loyalty points / membership transaction history.',
                'Retailer KYC Details (for Retailer Accounts): Shop name, PAN, GSTIN (if provided), and business verification documents submitted for wholesale ordering.',
                'Device & Technical Data: Basic browser/app session data, push/notification preferences, and diagnostic logs required to keep your session secure and reliable.',
            ],
        },
        {
            title: '2. How We Use Your Information',
            points: [
                'To create and verify your account (including Email OTP verification) and authenticate you securely.',
                'To process, confirm, dispatch, and deliver your orders accurately to your saved address.',
                'To manage your monthly membership, loyalty points wallet, shopping levels, and applicable offers.',
                'To send essential transactional notifications (order updates, KYC verification status, invoices, and support replies).',
                'To prevent fraud, unauthorized access, and misuse of our platform.',
            ],
        },
        {
            title: '3. Payments & Third-Party Services',
            points: [
                'Online payments (orders, membership activation, and loyalty points top-ups) are processed securely through Razorpay. We do not store your credit/debit card numbers, CVV, or UPI PIN on our servers.',
                'If you choose Continue with Google, authentication is handled via Google OAuth and we receive only your basic profile name and email address.',
                'We never sell, rent, or trade your personal information to third-party marketers.',
            ],
        },
        {
            title: '4. Data Security & Retention',
            points: [
                'All data transmitted between your device and our servers is protected using HTTPS/TLS encryption.',
                'Passwords and OTP verification codes are stored strictly in hashed form and are never stored or logged in plain text.',
                'We retain your account and order records only as long as necessary to provide our services and comply with applicable Indian tax, invoicing, and legal requirements.',
            ],
        },
        {
            title: '5. Account & Data Deletion Rights',
            points: [
                'You can view and update your saved profile details and delivery addresses anytime from your account settings.',
                `You may request deletion of your ${storeName} account and associated personal data at any time by contacting us via email (${storeEmail}) or phone (${storePhone}) from your registered contact details.`,
                'Upon verification, we will delete or anonymize your personal account data within 7 business days, except for billing/invoice records required to be retained by law.',
            ],
        },
        {
            title: '6. Policy Updates & Children’s Privacy',
            points: [
                `${storeName} is intended for general household and business ordering by users aged 18 and above. We do not knowingly collect personal data from children under 13.`,
                'We may update this Privacy Policy from time to time. Any updates will be published on this page with the revised effective date.',
            ],
        },
    ];

    return (
        <ShopLayout>
            <Head title={`Privacy Policy - ${storeName}`} />

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-purple-600 transition mb-5"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Store
                </Link>

                {/* Header Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs mb-6">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-3">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Privacy Policy
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                        {storeName} Privacy Policy
                    </h1>
                    <p className="text-xs text-slate-500 mt-1.5">
                        Effective Date: December 12, 2026
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed mt-4">
                        {storeName} values your privacy and is committed to protecting the personal information you share with us when using our website and mobile application. This Privacy Policy explains what information we collect, how we use it, and your rights regarding your data.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-100">
                        <div className="flex items-center gap-2.5 text-xs text-slate-600">
                            <Lock className="w-4 h-4 text-purple-600 shrink-0" />
                            <span>Encrypted HTTPS &amp; Hashed Credentials</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-xs text-slate-600">
                            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>No Selling of Personal Data</span>
                        </div>
                        <div className="flex items-center gap-2.5 text-xs text-slate-600">
                            <Trash2 className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Account Deletion on Request</span>
                        </div>
                    </div>
                </div>

                {/* Policy Sections */}
                <div className="space-y-4">
                    {sections.map((section) => (
                        <section
                            key={section.title}
                            className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs"
                        >
                            <h2 className="text-base font-bold text-slate-900 mb-3">
                                {section.title}
                            </h2>
                            <ul className="space-y-2.5 text-sm text-slate-600 leading-relaxed list-disc pl-5">
                                {section.points.map((point) => (
                                    <li key={point}>{point}</li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>

                {/* Contact Card */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs mt-6">
                    <h2 className="text-base font-bold text-slate-900 mb-2">
                        7. Contact &amp; Grievance Support
                    </h2>
                    <p className="text-sm text-slate-600 mb-4">
                        If you have any questions about this Privacy Policy or wish to request account/data deletion, please contact us:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600">
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50">
                            <Mail className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-900">Email</p>
                                <a href={`mailto:${storeEmail}`} className="hover:text-purple-600 break-all">
                                    {storeEmail}
                                </a>
                            </div>
                        </div>
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50">
                            <Phone className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-900">Phone</p>
                                <a href={`tel:${storePhone.replace(/\s+/g, '')}`} className="hover:text-purple-600">
                                    {storePhone}
                                </a>
                            </div>
                        </div>
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50">
                            <MapPin className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-900">Address</p>
                                <p>{storeAddress}</p>
                                {storeGstin && <p className="text-[11px] text-slate-500 mt-0.5">GSTIN: {storeGstin}</p>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </ShopLayout>
    );
}

