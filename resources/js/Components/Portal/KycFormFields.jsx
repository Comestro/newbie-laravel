import React, { useState } from 'react';
import AddressFormFields from './AddressFormFields';
import {
    Building2,
    Camera,
    FileText,
    MapPin,
    Phone,
    Store,
    UploadCloud,
} from 'lucide-react';

export default function KycFormFields({
    data,
    setData,
    errors = {},
    savedAddresses = [],
    onSelectSavedAddress,
    shopImagePreview = null,
    aadhaarFrontPreview = null,
    aadhaarBackPreview = null,
    onFileChange,
    requireGst = false,
    requireShopImage = true,
    requireAadhaar = true,
    requireAadhaarDocs = true,
    showPhone = true,
    showAddressCopyNote = true,
    stepOffset = 0,
}) {
    const [showAddressPicker, setShowAddressPicker] = useState(false);

    const handleSelectAddress = (addr) => {
        if (onSelectSavedAddress) {
            onSelectSavedAddress(addr);
        } else {
            setData((prev) => ({
                ...prev,
                line1: addr.line1,
                line2: addr.line2 || '',
                city: addr.city,
                state: addr.state,
                pincode: addr.pincode,
            }));
        }
        setShowAddressPicker(false);
    };

    return (
        <>
            {/* Shop & Business Information */}
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] font-bold text-[11px] flex items-center justify-center">
                        {1 + stepOffset}
                    </span>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                        Shop &amp; Business Information
                    </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Shop / Business Name <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                            <input
                                type="text"
                                value={data.shop_name}
                                onChange={(e) => setData('shop_name', e.target.value)}
                                placeholder="e.g. Sharma Provision & General Store"
                                className="w-full text-xs pl-8 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 outline-none transition"
                            />
                            <Store className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-3" />
                        </div>
                        {errors.shop_name && <p className="text-[10px] text-rose-600 mt-1">{errors.shop_name}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                            GST Number (GSTIN) {requireGst && <span className="text-rose-500">*</span>}
                        </label>
                        <div className="relative">
                            <input
                                type="text"
                                value={data.gst_number}
                                onChange={(e) => setData('gst_number', e.target.value.toUpperCase())}
                                placeholder="e.g. 08AAAAA0000A1Z5"
                                maxLength={15}
                                className="w-full text-xs pl-8 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 outline-none font-mono uppercase transition"
                            />
                            <FileText className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-3" />
                        </div>
                        {errors.gst_number && <p className="text-[10px] text-rose-600 mt-1">{errors.gst_number}</p>}
                    </div>

                    {showPhone && (
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                                Contact Phone Number (10 Digits) <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    maxLength={10}
                                    value={data.phone || ''}
                                    onChange={(e) => setData('phone', e.target.value.replace(/\D/g, ''))}
                                    placeholder="9876543210"
                                    className="w-full text-xs pl-8 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 outline-none font-mono transition"
                                />
                                <Phone className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-3" />
                            </div>
                            {errors.phone && <p className="text-[10px] text-rose-600 mt-1">{errors.phone}</p>}
                        </div>
                    )}
                </div>

                {/* Shop Physical Address using reusable AddressFormFields */}
                <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-stone-700 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#14532D]" />
                            <span>Shop Physical Address <span className="text-rose-500">*</span></span>
                        </label>
                        {savedAddresses.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowAddressPicker(!showAddressPicker)}
                                className="text-[11px] font-bold text-[#14532D] hover:text-[#0D351D] hover:underline cursor-pointer"
                            >
                                {showAddressPicker ? 'Hide Saved Addresses' : 'Select from Saved Addresses'}
                            </button>
                        )}
                    </div>

                    {showAddressPicker && savedAddresses.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-[#EDF5F0] border border-[#D5E8DC]">
                            {savedAddresses.map((addr) => (
                                <button
                                    key={addr.id}
                                    type="button"
                                    onClick={() => handleSelectAddress(addr)}
                                    className="p-2.5 rounded-xl border border-[#E6DFD3] bg-white text-left hover:border-[#14532D] hover:shadow-2xs transition cursor-pointer"
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-stone-900">{addr.label}</span>
                                        {addr.is_default && (
                                            <span className="text-[10px] bg-[#EDF5F0] text-[#14532D] font-bold px-1.5 py-0.5 rounded">
                                                Default
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-stone-600 mt-1 line-clamp-2">
                                        {addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state} - {addr.pincode}
                                    </p>
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="p-4 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2]/60">
                        <AddressFormFields
                            data={data}
                            setData={setData}
                            errors={errors}
                            showLabel={false}
                            showPhone={false}
                            line1Label="Shop / Building / Street Address"
                            line1Placeholder="Shop / Plot No., Market / Building Name, Street"
                            line2Placeholder="Area, Landmark, Sector"
                        />
                    </div>
                    {showAddressCopyNote && (
                        <p className="text-[11px] text-stone-700 bg-[#EDF5F0] p-2.5 rounded-xl border border-[#D5E8DC] flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-[#14532D] shrink-0" />
                            <span>This shop address will automatically be copied &amp; saved as your default delivery address.</span>
                        </p>
                    )}
                    {errors.shop_address && <p className="text-[10px] text-rose-600 mt-1">{errors.shop_address}</p>}
                </div>

                {/* Shop Front Photo Upload */}
                <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Shop Front / Storefront Image {requireShopImage && <span className="text-rose-500">*</span>}
                    </label>
                    <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border-2 border-dashed border-[#D6CCBC] hover:border-[#14532D] bg-[#FAF7F2] transition">
                        {shopImagePreview ? (
                            <div className="relative w-32 h-24 rounded-lg overflow-hidden border border-[#E6DFD3] shrink-0 bg-white">
                                <img
                                    src={shopImagePreview}
                                    alt="Shop Preview"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        ) : (
                            <div className="w-20 h-20 rounded-xl bg-[#EDF5F0] text-[#14532D] flex items-center justify-center shrink-0 border border-[#D5E8DC]">
                                <Camera className="w-8 h-8 opacity-75" />
                            </div>
                        )}

                        <div className="flex-1 text-center sm:text-left">
                            <p className="text-xs font-semibold text-stone-800">
                                {data.shop_image ? data.shop_image.name : 'Upload clear storefront photo'}
                            </p>
                            <p className="text-[11px] text-stone-500 mt-0.5">
                                Showing your shop signboard helps expedite instant verification. (JPG, PNG, max 4MB)
                            </p>
                            <label className="inline-block mt-2.5 px-3 py-1.5 bg-white border border-[#E6DFD3] hover:border-[#14532D] text-[#14532D] font-bold text-xs rounded-lg cursor-pointer hover:bg-[#EDF5F0] transition shadow-2xs">
                                <span>{shopImagePreview ? 'Change Shop Photo' : 'Choose Shop Photo'}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => onFileChange('shop_image', e.target.files[0])}
                                />
                            </label>
                        </div>
                    </div>
                    {errors.shop_image && <p className="text-[10px] text-rose-600 mt-1">{errors.shop_image}</p>}
                </div>
            </div>

            {/* Government Identity Verification (Aadhaar KYC) */}
            <div className="space-y-4 pt-4 border-t border-[#EFE9DE]">
                <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] font-bold text-[11px] flex items-center justify-center">
                        {2 + stepOffset}
                    </span>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                        Proprietor Aadhaar KYC
                    </h4>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                        Aadhaar Card Number (12 Digits) {requireAadhaar && <span className="text-rose-500">*</span>}
                    </label>
                    <div className="relative">
                        <input
                            type="text"
                            value={data.aadhaar_card}
                            onChange={(e) => setData('aadhaar_card', e.target.value.replace(/\D/g, ''))}
                            placeholder="123456789012"
                            maxLength={12}
                            className="w-full text-xs pl-8 pr-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 outline-none font-mono tracking-wider transition"
                        />
                        <Building2 className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-3" />
                    </div>
                    {errors.aadhaar_card && <p className="text-[10px] text-rose-600 mt-1">{errors.aadhaar_card}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Aadhaar Card Front Photo {requireAadhaarDocs && <span className="text-rose-500">*</span>}
                        </label>
                        <div className="border-2 border-dashed border-[#D6CCBC] hover:border-[#14532D] rounded-xl p-3.5 flex flex-col items-center justify-center gap-2 bg-[#FAF7F2] hover:bg-[#EDF5F0]/40 transition">
                            {aadhaarFrontPreview ? (
                                <div className="relative w-full h-32 rounded-lg overflow-hidden border border-[#E6DFD3] bg-white">
                                    <img
                                        src={aadhaarFrontPreview}
                                        alt="Aadhaar Front Preview"
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            ) : (
                                <div className="py-4 flex flex-col items-center">
                                    <UploadCloud className="w-7 h-7 text-stone-400 mb-1" />
                                    <span className="text-[11px] font-semibold text-stone-600">Front Side Photo</span>
                                    <span className="text-[10px] text-stone-400 mt-0.5">JPG, PNG (Max 4MB)</span>
                                </div>
                            )}

                            <label className="px-3 py-1.5 bg-white border border-[#E6DFD3] hover:border-[#14532D] text-[#14532D] font-bold text-xs rounded-lg cursor-pointer hover:bg-[#EDF5F0] transition shadow-2xs">
                                <span>{aadhaarFrontPreview ? 'Change Front Image' : 'Select Front Image'}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => onFileChange('aadhaar_front', e.target.files[0])}
                                />
                            </label>
                        </div>
                        {errors.aadhaar_front && <p className="text-[10px] text-rose-600 mt-1">{errors.aadhaar_front}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1">
                            Aadhaar Card Back Photo {requireAadhaarDocs && <span className="text-rose-500">*</span>}
                        </label>
                        <div className="border-2 border-dashed border-[#D6CCBC] hover:border-[#14532D] rounded-xl p-3.5 flex flex-col items-center justify-center gap-2 bg-[#FAF7F2] hover:bg-[#EDF5F0]/40 transition">
                            {aadhaarBackPreview ? (
                                <div className="relative w-full h-32 rounded-lg overflow-hidden border border-[#E6DFD3] bg-white">
                                    <img
                                        src={aadhaarBackPreview}
                                        alt="Aadhaar Back Preview"
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            ) : (
                                <div className="py-4 flex flex-col items-center">
                                    <UploadCloud className="w-7 h-7 text-stone-400 mb-1" />
                                    <span className="text-[11px] font-semibold text-stone-600">Back Side Photo</span>
                                    <span className="text-[10px] text-stone-400 mt-0.5">JPG, PNG (Max 4MB)</span>
                                </div>
                            )}

                            <label className="px-3 py-1.5 bg-white border border-[#E6DFD3] hover:border-[#14532D] text-[#14532D] font-bold text-xs rounded-lg cursor-pointer hover:bg-[#EDF5F0] transition shadow-2xs">
                                <span>{aadhaarBackPreview ? 'Change Back Image' : 'Select Back Image'}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => onFileChange('aadhaar_back', e.target.files[0])}
                                />
                            </label>
                        </div>
                        {errors.aadhaar_back && <p className="text-[10px] text-rose-600 mt-1">{errors.aadhaar_back}</p>}
                    </div>
                </div>
            </div>
        </>
    );
}

