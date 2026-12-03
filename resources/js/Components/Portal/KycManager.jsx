import React, { useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import toast from 'react-hot-toast';
import KycFormFields from './KycFormFields';
import { resolveImageUrl } from '../../utils/media';
import {
    ShieldCheck,
    AlertCircle,
    Camera,
    CheckCircle2,
    Clock,
    FileText,
    MapPin,
    Check,
    Edit3,
    Eye,
    Lock,
    Store,
    X,
} from 'lucide-react';

const parseInitialAddress = (user) => {
    const defaultAddr = user?.addresses?.find((a) => a.is_default) || user?.addresses?.[0];
    if (defaultAddr) {
        return {
            line1: defaultAddr.line1 || '',
            line2: defaultAddr.line2 || '',
            city: defaultAddr.city || '',
            state: defaultAddr.state || '',
            pincode: defaultAddr.pincode || '',
        };
    }
    const raw = user?.shop_address || '';
    if (!raw) return { line1: '', line2: '', city: '', state: '', pincode: '' };

    const pinMatch = raw.match(/(\d{6})/);
    const pincode = pinMatch ? pinMatch[1] : '';
    const withoutPin = raw.replace(/[-,\s]*\b\d{6}\b/, '').trim();
    const parts = withoutPin.split(',').map((p) => p.trim()).filter(Boolean);

    if (parts.length >= 3) {
        return {
            line1: parts[0] || '',
            line2: parts.length > 3 ? parts.slice(1, -2).join(', ') : '',
            city: parts[parts.length - 2] || '',
            state: parts[parts.length - 1] || '',
            pincode,
        };
    }

    return { line1: raw, line2: '', city: '', state: '', pincode };
};

export default function KycManager({ user, isRetailer = false }) {
    const hasSubmittedDocs = Boolean(
        user?.shop_address || user?.aadhaar_card || user?.aadhaar_card_front || user?.aadhaar_card_back
    );
    const isSubmitted =
        (user?.apply_status === 'PENDING' && hasSubmittedDocs) || user?.apply_status === 'SUBMITTED';
    const isVerified = user?.is_kyc_approved || user?.apply_status === 'VERIFIED';
    const isRejected = user?.apply_status === 'REJECTED';

    const [isEditing, setIsEditing] = useState(!isVerified && (!isSubmitted || isRejected));
    const formCardRef = useRef(null);

    // Image previews
    const [shopImagePreview, setShopImagePreview] = useState(resolveImageUrl(user?.shop_image));
    const [aadhaarFrontPreview, setAadhaarFrontPreview] = useState(resolveImageUrl(user?.aadhaar_card_front));
    const [aadhaarBackPreview, setAadhaarBackPreview] = useState(resolveImageUrl(user?.aadhaar_card_back));

    const initialAddr = parseInitialAddress(user);

    const { data, setData, post, processing, errors } = useForm({
        shop_name: user?.shop_name || '',
        phone: user?.phone || '',
        line1: initialAddr.line1,
        line2: initialAddr.line2,
        city: initialAddr.city,
        state: initialAddr.state,
        pincode: initialAddr.pincode,
        shop_address: user?.shop_address || '',
        gst_number: user?.gst_number || '',
        shop_image: null,
        avatar: null,
        aadhaar_card: user?.aadhaar_card || '',
        aadhaar_front: null,
        aadhaar_back: null,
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
        post('/apply-to-retailer', {
            preserveScroll: false,
            forceFormData: true,
            onSuccess: () => {
                setIsEditing(false);
            },
            onError: (errs) => {
                const firstError = Object.values(errs || {})[0];
                toast.error(firstError || 'Please check all required KYC fields.');
                formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
        });
    };

    return (
        <div className="space-y-5">
            {/* 1. Status Banners */}
            {isVerified && (
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-950 shadow-xs">
                    <div className="flex items-start gap-3.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 text-emerald-700">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-bold text-sm text-emerald-900">KYC Verified & Store Approved</h3>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-200/80 text-emerald-800 whitespace-nowrap shrink-0">
                                    Verified Retailer
                                </span>
                            </div>
                            <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                                Your store credentials and Aadhaar ID have been successfully verified. You now have full access to wholesale tier pricing and checkout.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {isSubmitted && !isVerified && (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-950 shadow-xs">
                    <div className="flex items-start gap-3.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center shrink-0 text-amber-700">
                            <Clock className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-bold text-sm text-amber-900">Verification in Progress</h3>
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-800 whitespace-nowrap shrink-0">
                                    Pending Review
                                </span>
                            </div>
                            <p className="text-xs text-amber-800 mt-1.5 leading-relaxed">
                                Thank you for submitting your KYC details. Our team is reviewing your documents, and you will be notified once your account is approved.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {isRejected && (
                <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-950 shadow-xs">
                    <div className="flex items-start gap-3.5">
                        <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0 text-rose-700">
                            <AlertCircle className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-sm text-rose-900">KYC Verification Rejected</h3>
                            <div className="mt-2 p-3 bg-white/80 rounded-xl border border-rose-200 text-xs text-rose-900">
                                <strong className="font-semibold block text-[11px] uppercase tracking-wider text-rose-600 mb-0.5">Reason for rejection:</strong>
                                <span>{user?.kyc_reject_reason || 'Please provide clear, legible documents and a valid shop address.'}</span>
                            </div>
                            <p className="text-xs text-rose-700 mt-2">
                                Please correct the highlighted issues below and resubmit your application.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* 2. Submitted Information Summary Card (Shown when under review or verified) */}
            {(isSubmitted || isVerified) && !isEditing && (
                <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-6 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <Store className="w-4 h-4 text-purple-600 shrink-0" />
                                <span>Registered Store Profile</span>
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">Store details submitted for Newbie retailer partner account</p>
                        </div>
                        {!isVerified && (
                            <button
                                type="button"
                                onClick={() => setIsEditing(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-purple-300 text-xs font-semibold text-slate-700 hover:text-purple-600 bg-white hover:bg-purple-50/50 transition cursor-pointer shrink-0"
                            >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit Details</span>
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Shop Name</span>
                            <p className="font-semibold text-slate-900 text-sm capitalize">{user?.shop_name || 'N/A'}</p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">GST Number (GSTIN)</span>
                            <p className="font-mono font-semibold text-slate-900">
                                {user?.gst_number || <span className="text-slate-400 font-sans font-normal">Not Provided (Unregistered)</span>}
                            </p>
                        </div>

                        <div className="md:col-span-2 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-purple-600" />
                                <span>Shop Physical Address</span>
                            </span>
                            <p className="text-slate-800 leading-relaxed capitalize">{user?.shop_address || 'No physical address provided yet.'}</p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Contact Phone</span>
                            <p className="font-mono font-semibold text-slate-900">{user?.phone || 'N/A'}</p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Aadhaar Card Number</span>
                            <p className="font-mono font-semibold text-slate-900">
                                {user?.aadhaar_card ? `XXXX-XXXX-${user.aadhaar_card.slice(-4)}` : 'N/A'}
                            </p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Verification Status</span>
                            <p className="font-semibold text-slate-900">
                                {isVerified ? (
                                    <span className="text-emerald-600 font-bold">Approved</span>
                                ) : isRejected ? (
                                    <span className="text-rose-600 font-bold">Rejected</span>
                                ) : (
                                    <span className="text-amber-600 font-bold">Under Review</span>
                                )}
                            </p>
                        </div>
                    </div>

                    {/* Document Thumbnails Preview */}
                    <div>
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2.5">
                            Uploaded Documents & Photos
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 text-center">
                                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">Shop Front Photo</p>
                                {(shopImagePreview || user?.shop_image) ? (
                                    <img
                                        src={shopImagePreview || resolveImageUrl(user.shop_image)}
                                        alt="Shop Front"
                                        className="h-40 w-full object-contain bg-white p-1 rounded-lg border border-slate-200"
                                    />
                                ) : (
                                    <div className="h-40 flex flex-col items-center justify-center text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white">
                                        <Camera className="w-5 h-5 mb-1" />
                                        <span className="text-[10px]">No shop photo</span>
                                    </div>
                                )}
                            </div>

                            <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 text-center">
                                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">Aadhaar Front</p>
                                {(aadhaarFrontPreview || user?.aadhaar_card_front) ? (
                                    <img
                                        src={aadhaarFrontPreview || resolveImageUrl(user.aadhaar_card_front)}
                                        alt="Aadhaar Front"
                                        className="h-40 w-full object-contain bg-white p-1 rounded-lg border border-slate-200"
                                    />
                                ) : (
                                    <div className="h-40 flex flex-col items-center justify-center text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white">
                                        <FileText className="w-5 h-5 mb-1" />
                                        <span className="text-[10px]">No front image</span>
                                    </div>
                                )}
                            </div>

                            <div className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 text-center">
                                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1.5">Aadhaar Back</p>
                                {(aadhaarBackPreview || user?.aadhaar_card_back) ? (
                                    <img
                                        src={aadhaarBackPreview || resolveImageUrl(user.aadhaar_card_back)}
                                        alt="Aadhaar Back"
                                        className="h-40 w-full object-contain bg-white p-1 rounded-lg border border-slate-200"
                                    />
                                ) : (
                                    <div className="h-40 flex flex-col items-center justify-center text-slate-400 border border-dashed border-slate-200 rounded-lg bg-white">
                                        <FileText className="w-5 h-5 mb-1" />
                                        <span className="text-[10px]">No back image</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* 3. The Redesigned Application / Resubmission Form */}
            {isEditing && !isVerified && (
                <div ref={formCardRef} className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-6 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-5">
                        <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
                                <span>{isRetailer ? 'Retailer Verification & Store Details' : 'Retailer Partner Application'}</span>
                            </h3>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Enter your business credentials and upload Aadhaar ID for wholesale partner approval.
                            </p>
                        </div>
                        {(isSubmitted || isVerified) && (
                            <button
                                type="button"
                                onClick={() => setIsEditing(false)}
                                className="text-xs font-semibold text-slate-500 hover:text-slate-700 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition cursor-pointer shrink-0"
                            >
                                Cancel
                            </button>
                        )}
                    </div>

                    <form onSubmit={handleSubmit} noValidate className="space-y-6">
                        <KycFormFields
                            data={data}
                            setData={setData}
                            errors={errors}
                            savedAddresses={user?.addresses || []}
                            shopImagePreview={shopImagePreview}
                            aadhaarFrontPreview={aadhaarFrontPreview}
                            aadhaarBackPreview={aadhaarBackPreview}
                            onFileChange={handleFileChange}
                        />

                        {Object.keys(errors).length > 0 && (
                            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-1">
                                <p className="font-semibold">Please fix the following before submitting:</p>
                                <ul className="list-disc pl-4 space-y-0.5">
                                    {Object.values(errors).map((err, idx) => (
                                        <li key={idx}>{err}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Submit Actions */}
                        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>Encrypted 256-bit storage. Exclusively used for retailer verification.</span>
                            </p>

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full sm:w-auto px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                            >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                    {processing
                                        ? 'Submitting Verification...'
                                        : isRejected
                                        ? 'Resubmit KYC Documents'
                                        : isSubmitted
                                        ? 'Update & Resubmit Verification'
                                        : 'Submit KYC for Review'}
                                </span>
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
