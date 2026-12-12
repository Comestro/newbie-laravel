import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import KycFormFields from '../../Components/Portal/KycFormFields';
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react';

export default function ReviewRetailerCreate() {
    const [showPassword, setShowPassword] = useState(false);
    const [shopImagePreview, setShopImagePreview] = useState(null);
    const [aadhaarFrontPreview, setAadhaarFrontPreview] = useState(null);
    const [aadhaarBackPreview, setAadhaarBackPreview] = useState(null);

    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        shop_name: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        pincode: '',
        gst_number: '',
        shop_image: null,
        aadhaar_card: '',
        aadhaar_front: null,
        aadhaar_back: null,
        verify_immediately: false,
    });

    const handleFileChange = (field, file) => {
        setData(field, file);
        if (file) {
            const previewUrl = URL.createObjectURL(file);
            if (field === 'shop_image') setShopImagePreview(previewUrl);
            if (field === 'aadhaar_front') setAadhaarFrontPreview(previewUrl);
            if (field === 'aadhaar_back') setAadhaarBackPreview(previewUrl);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/admin/review-retailer', {
            forceFormData: true,
        });
    };

    return (
        <AdminLayout
            title="Add New Retailer"
            subtitle="Create a retailer account, shop details, and KYC documents"
            action={
                <Link
                    href="/admin/review-retailer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-[#E6DFD3] text-xs font-semibold text-stone-700 hover:bg-[#FAF7F2] transition"
                >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Retailers</span>
                </Link>
            }
        >
            <Head title="Add Retailer - Admin Console" />

            <div className="max-w-3xl bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs">
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                    {/* Account Credentials */}
                    <div className="space-y-4 pb-4 border-b border-[#EFE9DE]">
                        <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] font-bold text-[11px] flex items-center justify-center">
                                1
                            </span>
                            <h4 className="font-display text-sm font-bold text-stone-800">
                                Account Credentials
                            </h4>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-stone-700 mb-1">
                                    Full Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Rohan Sharma"
                                    className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                />
                                {errors.name && <p className="text-[11px] text-rose-500 mt-1">{errors.name}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 mb-1">
                                    Email <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="retailer@example.com"
                                    className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                />
                                {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 mb-1">
                                    Phone (10 digits) <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={10}
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value.replace(/\D/g, ''))}
                                    placeholder="9876543210"
                                    className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                />
                                {errors.phone && <p className="text-[11px] text-rose-500 mt-1">{errors.phone}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-stone-700 mb-1">
                                    Password <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="Min 6 characters"
                                        className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white pl-3 pr-9 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute right-2.5 top-2 text-stone-400 hover:text-stone-600 transition cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.password && <p className="text-[11px] text-rose-500 mt-1">{errors.password}</p>}
                            </div>
                        </div>
                    </div>

                    {/* Shared Retailer KYC Form Component */}
                    <KycFormFields
                        data={data}
                        setData={setData}
                        errors={errors}
                        shopImagePreview={shopImagePreview}
                        aadhaarFrontPreview={aadhaarFrontPreview}
                        aadhaarBackPreview={aadhaarBackPreview}
                        onFileChange={handleFileChange}
                        requireGst={false}
                        requireShopImage={false}
                        requireAadhaar={false}
                        requireAadhaarDocs={false}
                        showPhone={false}
                        showAddressCopyNote={false}
                        stepOffset={1}
                    />

                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-xs cursor-pointer">
                        <input
                            type="checkbox"
                            checked={data.verify_immediately}
                            onChange={(e) => setData('verify_immediately', e.target.checked)}
                            className="rounded accent-[#14532D]"
                        />
                        <span className="font-semibold text-stone-800">
                            Approve KYC immediately (retailer can place bulk orders right away)
                        </span>
                    </label>

                    <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EFE9DE]">
                        <Link
                            href="/admin/review-retailer"
                            className="px-4 py-2.5 rounded-xl border border-[#E6DFD3] text-xs font-semibold text-stone-600 hover:bg-[#FAF7F2]"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={processing}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#14532D] hover:bg-[#0D351D] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                        >
                            <Check className="w-3.5 h-3.5" />
                            <span>{processing ? 'Creating...' : 'Create Retailer'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}

