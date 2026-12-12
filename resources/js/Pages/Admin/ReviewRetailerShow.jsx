import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import ConfirmModal from '../../Components/ConfirmModal';
import UserOrderHistory from '../../Components/Admin/UserOrderHistory';
import UserLoyaltyMembershipCard from '../../Components/Admin/UserLoyaltyMembershipCard';
import { resolveImageUrl } from '../../utils/media';
import {
    ArrowLeft,
    Building2,
    CheckCircle2,
    ExternalLink,
    FileText,
    Loader2,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Save,
    ShieldAlert,
    ShieldCheck,
    Trash2,
    Upload,
    User,
    X,
    XCircle,
} from 'lucide-react';

export default function ReviewRetailerShow({ applicant, orders = [], loyaltyTransactions = [] }) {
    const [rejectReason, setRejectReason] = useState('');
    const [showRejectForm, setShowRejectForm] = useState(false);
    const [confirmApprove, setConfirmApprove] = useState(false);
    const [loading, setLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [uploadingDocField, setUploadingDocField] = useState(null);

    const editForm = useForm({
        name: applicant.name || '',
        email: applicant.email || '',
        phone: applicant.phone || '',
        shop_name: applicant.shop_name || '',
        shop_address: applicant.shop_address || '',
        gst_number: applicant.gst_number || '',
        aadhaar_card: applicant.aadhaar_card || '',
    });

    const handleSaveEdit = (e) => {
        e.preventDefault();
        editForm.post(route('admin.reviewretailer.update', applicant.id), {
            preserveScroll: true,
            onSuccess: () => setIsEditing(false),
        });
    };

    const handleDirectDocUpload = (field, file) => {
        if (!file) return;
        setUploadingDocField(field);
        router.post(
            route('admin.reviewretailer.update', applicant.id),
            { document_only: true, [field]: file },
            {
                forceFormData: true,
                preserveScroll: true,
                onFinish: () => setUploadingDocField(null),
            }
        );
    };

    const handleDeleteDoc = (field) => {
        setUploadingDocField(field);
        router.post(
            route('admin.reviewretailer.update', applicant.id),
            { document_only: true, delete_document: field },
            {
                preserveScroll: true,
                onFinish: () => setUploadingDocField(null),
            }
        );
    };

    const status = applicant?.apply_status || 'PENDING';

    const statusBadge = {
        VERIFIED: 'bg-[#EDF5F0] text-[#14532D] border-[#D5E8DC]',
        REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
        PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    }[status] || 'bg-[#FAF7F2] text-stone-600 border-[#E6DFD3]';

    const executeApprove = () => {
        setLoading(true);
        router.post(route('admin.reviewretailer.approve', applicant.id), {}, {
            preserveScroll: true,
            onFinish: () => {
                setLoading(false);
                setConfirmApprove(false);
            },
        });
    };

    const handleReject = (e) => {
        e.preventDefault();
        if (!rejectReason.trim()) return;

        setLoading(true);
        router.post(route('admin.reviewretailer.reject', applicant.id), {
            reject_reason: rejectReason,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setShowRejectForm(false);
                setRejectReason('');
            },
            onFinish: () => setLoading(false),
        });
    };

    const documents = [
        { field: 'shop_image', label: 'Shop Photo', url: resolveImageUrl(applicant.shop_image), empty: 'No shop photo uploaded' },
        { field: 'aadhaar_front', label: 'Aadhaar Front', url: resolveImageUrl(applicant.aadhaar_front), empty: 'No front image uploaded' },
        { field: 'aadhaar_back', label: 'Aadhaar Back', url: resolveImageUrl(applicant.aadhaar_back), empty: 'No back image uploaded' },
    ];

    return (
        <AdminLayout
            title={`Retailer KYC: ${applicant.name}`}
            subtitle="Review complete store credentials, GST details, and identity documents"
            action={
                <Link
                    href={route('admin.reviewretailer', { status })}
                    className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-[#14532D]"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to KYC List</span>
                </Link>
            }
        >
            <Head title={`KYC: ${applicant.name} - Admin Console`} />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Left Column: Details & Documents */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Applicant & Business Details */}
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9DE] pb-3">
                            <h2 className="font-display text-base font-bold text-stone-900 flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-[#14532D]" />
                                <span>Applicant &amp; Business Information</span>
                            </h2>
                            <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge}`}>
                                    {status}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setIsEditing((prev) => !prev)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E6DFD3] bg-[#FFFDF9] hover:bg-[#EDF5F0] hover:border-[#D5E8DC] text-xs font-semibold text-stone-700 hover:text-[#14532D] transition cursor-pointer"
                                >
                                    {isEditing ? (
                                        <>
                                            <X className="w-3.5 h-3.5" />
                                            <span>Cancel</span>
                                        </>
                                    ) : (
                                        <>
                                            <Pencil className="w-3.5 h-3.5" />
                                            <span>Edit Details &amp; KYC</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        {isEditing ? (
                            <form onSubmit={handleSaveEdit} className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                    <div>
                                        <label className="block font-semibold text-stone-700 mb-1">Applicant Name</label>
                                        <input
                                            type="text"
                                            value={editForm.data.name}
                                            onChange={(e) => editForm.setData('name', e.target.value)}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.name && <p className="text-rose-500 mt-1">{editForm.errors.name}</p>}
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-stone-700 mb-1">Shop / Business Name</label>
                                        <input
                                            type="text"
                                            value={editForm.data.shop_name}
                                            onChange={(e) => editForm.setData('shop_name', e.target.value)}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.shop_name && <p className="text-rose-500 mt-1">{editForm.errors.shop_name}</p>}
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-stone-700 mb-1">Email Address</label>
                                        <input
                                            type="email"
                                            value={editForm.data.email}
                                            onChange={(e) => editForm.setData('email', e.target.value)}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.email && <p className="text-rose-500 mt-1">{editForm.errors.email}</p>}
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-stone-700 mb-1">Phone Number</label>
                                        <input
                                            type="tel"
                                            maxLength={10}
                                            value={editForm.data.phone}
                                            onChange={(e) => editForm.setData('phone', e.target.value)}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.phone && <p className="text-rose-500 mt-1">{editForm.errors.phone}</p>}
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-stone-700 mb-1">GST Number (GSTIN)</label>
                                        <input
                                            type="text"
                                            value={editForm.data.gst_number}
                                            onChange={(e) => editForm.setData('gst_number', e.target.value.toUpperCase())}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs font-mono uppercase text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.gst_number && <p className="text-rose-500 mt-1">{editForm.errors.gst_number}</p>}
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-stone-700 mb-1">Aadhaar Number (12 digits)</label>
                                        <input
                                            type="text"
                                            maxLength={12}
                                            value={editForm.data.aadhaar_card}
                                            onChange={(e) => editForm.setData('aadhaar_card', e.target.value)}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs font-mono text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.aadhaar_card && <p className="text-rose-500 mt-1">{editForm.errors.aadhaar_card}</p>}
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block font-semibold text-stone-700 mb-1">Shop Physical Address</label>
                                        <textarea
                                            rows={2}
                                            value={editForm.data.shop_address}
                                            onChange={(e) => editForm.setData('shop_address', e.target.value)}
                                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                        />
                                        {editForm.errors.shop_address && <p className="text-rose-500 mt-1">{editForm.errors.shop_address}</p>}
                                    </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-2 border-t border-[#EFE9DE]">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditing(false)}
                                        className="px-4 py-2 rounded-xl border border-[#E6DFD3] text-xs font-semibold text-stone-700 hover:bg-[#FAF7F2] cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={editForm.processing}
                                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#14532D] hover:bg-[#0D351D] disabled:opacity-60 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                                    >
                                        <Save className="w-3.5 h-3.5" />
                                        <span>{editForm.processing ? 'Saving...' : 'Save Changes'}</span>
                                    </button>
                                </div>
                            </form>
                        ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <User className="w-3 h-3" /> Applicant Name
                                </span>
                                <p className="font-bold text-stone-900 mt-1">{applicant.name}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <Building2 className="w-3 h-3" /> Shop / Business Name
                                </span>
                                <p className="font-bold text-stone-900 mt-1">{applicant.shop_name || 'N/A'}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <Mail className="w-3 h-3" /> Email Address
                                </span>
                                <p className="font-semibold text-stone-800 mt-1">{applicant.email}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <Phone className="w-3 h-3" /> Phone Number
                                </span>
                                <p className="font-semibold text-stone-800 font-mono mt-1">{applicant.phone || 'Not provided'}</p>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <FileText className="w-3 h-3" /> GST Number (GSTIN)
                                </span>
                                <p className="font-bold text-stone-900 font-mono mt-1">
                                    {applicant.gst_number || <span className="text-stone-400 font-sans font-normal">Not Provided</span>}
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <ShieldCheck className="w-3 h-3" /> Aadhaar Number
                                </span>
                                <p className="font-bold text-stone-900 font-mono mt-1">{applicant.aadhaar_card || 'Not provided'}</p>
                            </div>

                            <div className="sm:col-span-2 p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE9DE]">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                                    <MapPin className="w-3 h-3" /> Shop Physical Address
                                </span>
                                <p className="font-semibold text-stone-800 mt-1">
                                    {applicant.shop_address || <span className="text-stone-400 font-normal">Not Provided</span>}
                                </p>
                            </div>
                        </div>
                        )}
                    </div>

                    {/* Uploaded Documents */}
                    <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs space-y-4">
                        <h2 className="font-display text-base font-bold text-stone-900 border-b border-[#EFE9DE] pb-3">
                            Uploaded Documents
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {documents.map((doc) => (
                                <div key={doc.label} className="border border-[#E6DFD3] rounded-xl p-3 bg-[#FAF7F2] flex flex-col">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                                            {doc.label}
                                        </span>
                                        {doc.url && (
                                            <a
                                                href={doc.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-[10px] font-semibold text-[#14532D] hover:text-[#0D351D] inline-flex items-center gap-0.5"
                                            >
                                                <span>Open</span>
                                                <ExternalLink className="w-3 h-3" />
                                            </a>
                                        )}
                                    </div>
                                    <div className="relative h-44 rounded-lg overflow-hidden group">
                                        {doc.url ? (
                                            <>
                                                <a href={doc.url} target="_blank" rel="noreferrer" className="block h-full w-full overflow-hidden rounded-lg border border-[#E6DFD3] bg-white">
                                                    <img
                                                        src={doc.url}
                                                        alt={doc.label}
                                                        className="h-full w-full object-contain group-hover:scale-105 transition duration-200"
                                                    />
                                                </a>
                                                {uploadingDocField !== doc.field && (
                                                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-stone-950/75 via-stone-950/40 to-transparent flex items-center gap-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 z-10">
                                                        <label
                                                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9]/95 hover:bg-white text-[11px] font-semibold text-[#14532D] shadow-xs transition ${
                                                                uploadingDocField !== null
                                                                    ? 'opacity-60 cursor-not-allowed pointer-events-none'
                                                                    : 'cursor-pointer'
                                                            }`}
                                                        >
                                                            <Upload className="w-3.5 h-3.5" />
                                                            <span>Replace</span>
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                className="hidden"
                                                                disabled={uploadingDocField !== null}
                                                                onChange={(e) => {
                                                                    const file = e.target.files?.[0];
                                                                    e.target.value = '';
                                                                    handleDirectDocUpload(doc.field, file);
                                                                }}
                                                            />
                                                        </label>
                                                        <button
                                                            type="button"
                                                            disabled={uploadingDocField !== null}
                                                            onClick={() => handleDeleteDoc(doc.field)}
                                                            title={`Delete ${doc.label}`}
                                                            aria-label={`Delete ${doc.label}`}
                                                            className="px-2.5 py-1.5 rounded-lg bg-rose-600/95 hover:bg-rose-600 text-white shadow-xs transition cursor-pointer disabled:opacity-50"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <div className="h-full rounded-lg border border-dashed border-[#D6CEC0] bg-[#FFFDF9] flex flex-col items-center justify-center gap-2.5 text-[11px] text-stone-400 text-center px-3">
                                                <span>{doc.empty}</span>
                                                <label
                                                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D5E8DC] bg-[#EDF5F0] text-[11px] font-semibold text-[#14532D] transition ${
                                                        uploadingDocField !== null
                                                            ? 'opacity-60 cursor-not-allowed pointer-events-none'
                                                            : 'hover:bg-[#DDECE2] cursor-pointer'
                                                    }`}
                                                >
                                                    <Upload className="w-3.5 h-3.5" />
                                                    <span>Upload Image</span>
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        disabled={uploadingDocField !== null}
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            e.target.value = '';
                                                            handleDirectDocUpload(doc.field, file);
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                        )}
                                        {uploadingDocField === doc.field && (
                                            <div className="absolute inset-0 bg-[#FFFDF9]/90 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2 z-20 animate-pulse">
                                                <Loader2 className="w-6 h-6 text-[#14532D] animate-spin" />
                                                <span className="text-[11px] font-semibold text-[#14532D]">Processing image...</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Retailer Order History */}
                    <UserOrderHistory orders={orders} />
                </div>

                {/* Right Column: Decision, Timeline & Membership */}
                <div className="space-y-6">
                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs space-y-4">
                    <h2 className="font-display text-base font-bold text-stone-900 border-b border-[#EFE9DE] pb-3">
                        Verification Decision
                    </h2>

                    <div className="text-xs text-stone-500 space-y-1">
                        <p>
                            <strong className="text-stone-700">Applied On:</strong>{' '}
                            {applicant.created_at ? new Date(applicant.created_at).toLocaleString('en-IN') : '—'}
                        </p>
                        {applicant.approved_at && (
                            <p>
                                <strong className="text-stone-700">Approved On:</strong>{' '}
                                {new Date(applicant.approved_at).toLocaleString('en-IN')}
                            </p>
                        )}
                    </div>

                    {status === 'REJECTED' && applicant.rejection_reason && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                            <p className="font-bold flex items-center gap-1.5">
                                <ShieldAlert className="w-4 h-4 text-rose-600" />
                                Rejection Reason
                            </p>
                            <p className="first-letter:uppercase">{applicant.rejection_reason}</p>
                        </div>
                    )}

                    {showRejectForm ? (
                        <form onSubmit={handleReject} className="space-y-3 pt-2 border-t border-[#EFE9DE]">
                            <label className="block text-xs font-semibold text-stone-700">
                                {status === 'VERIFIED' ? 'Reason for revoking approval' : 'Reason for rejection'}
                            </label>
                            <textarea
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                rows={3}
                                required
                                minLength={5}
                                placeholder="e.g. Incomplete or invalid documents..."
                                className="w-full text-xs p-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl transition cursor-pointer disabled:opacity-50"
                                >
                                    {status === 'VERIFIED' ? 'Confirm Revoke' : 'Confirm Rejection'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowRejectForm(false)}
                                    className="px-4 py-2 border border-[#E6DFD3] text-stone-600 text-xs font-semibold rounded-xl hover:bg-[#FAF7F2] transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    ) : status === 'VERIFIED' ? (
                        <div className="space-y-3 pt-2 border-t border-[#EFE9DE]">
                            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#EDF5F0] border border-[#D5E8DC] text-[#14532D] text-xs font-semibold">
                                <CheckCircle2 className="w-4 h-4 text-[#14532D] shrink-0" />
                                <span>Retailer account is approved and verified.</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowRejectForm(true)}
                                className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <XCircle className="w-4 h-4" />
                                <span>Revoke Approval</span>
                            </button>
                        </div>
                    ) : status === 'REJECTED' ? (
                        <div className="pt-2 border-t border-[#EFE9DE]">
                            <button
                                type="button"
                                onClick={() => setConfirmApprove(true)}
                                className="w-full py-2.5 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Re-approve Retailer</span>
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2.5 pt-2 border-t border-[#EFE9DE]">
                            <button
                                type="button"
                                onClick={() => setConfirmApprove(true)}
                                className="w-full py-2.5 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Approve Retailer</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowRejectForm(true)}
                                className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <XCircle className="w-4 h-4" />
                                <span>Reject with Reason</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Membership & Loyalty Points */}
                <UserLoyaltyMembershipCard user={applicant} transactions={loyaltyTransactions} compact />
                </div>
            </div>

            <ConfirmModal
                isOpen={confirmApprove}
                title="Approve Retailer Application"
                message="Are you sure you want to approve this retailer account? They will be granted retailer pricing and catalog access."
                confirmText="Approve Application"
                variant="success"
                onConfirm={executeApprove}
                onClose={() => setConfirmApprove(false)}
                loading={loading}
            />
        </AdminLayout>
    );
}

