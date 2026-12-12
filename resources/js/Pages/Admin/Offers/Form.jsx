import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Save } from 'lucide-react';

export default function Form({ offer = null, categories = [] }) {
    const isEditing = Boolean(offer);

    const { data, setData, post, put, processing, errors } = useForm({
        title: offer?.title || '',
        description: offer?.description || '',
        badge_text: offer?.badge_text || '',
        type: offer?.type || 'FIXED',
        value: offer?.value || '',
        max_discount_amount: offer?.max_discount_amount || '',
        min_order_amount: offer?.min_order_amount ?? 0,
        audience: offer?.audience || 'ALL',
        scope: offer?.scope || 'ALL_PRODUCTS',
        category_id: offer?.category_id || '',
        starts_at: offer?.starts_at ? offer.starts_at.slice(0, 10) : '',
        expires_at: offer?.expires_at ? offer.expires_at.slice(0, 10) : '',
        is_active: offer?.is_active ?? true,
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEditing) {
            put(`/admin/offers/${offer.id}`);
        } else {
            post('/admin/offers');
        }
    };

    return (
        <AdminLayout
            title={isEditing ? `Edit Offer: ${offer.title}` : 'Create Offer'}
            subtitle="Configure automatic discount rules for new users, all users, or specific categories"
            action={
                <Link
                    href="/admin/offers"
                    className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-[#14532D]"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Offers</span>
                </Link>
            }
        >
            <Head title={`${isEditing ? 'Edit' : 'Create'} Offer - Admin Console`} />

            <form onSubmit={handleSubmit} noValidate className="max-w-2xl bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Offer Title *</label>
                        <input
                            type="text"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            placeholder="e.g. New User ₹100 Off or 10% Off on Milk"
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.title && <p className="text-xs text-rose-500 mt-1">{errors.title}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Audience *</label>
                        <select
                            value={data.audience}
                            onChange={(e) => setData('audience', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        >
                            <option value="ALL">All Users (Special Discount)</option>
                            <option value="NEW_USERS">New Users (First Order)</option>
                            <option value="CUSTOMERS">Customers Only</option>
                            <option value="RETAILERS">Retailers Only</option>
                        </select>
                        {errors.audience && <p className="text-xs text-rose-500 mt-1">{errors.audience}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Applies To *</label>
                        <select
                            value={data.scope}
                            onChange={(e) => setData('scope', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        >
                            <option value="ALL_PRODUCTS">All Products</option>
                            <option value="CATEGORY">Specific Category (+ Subcategories)</option>
                        </select>
                        {errors.scope && <p className="text-xs text-rose-500 mt-1">{errors.scope}</p>}
                    </div>

                    {data.scope === 'CATEGORY' && (
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-stone-700 mb-1.5">Select Category *</label>
                            <select
                                value={data.category_id}
                                onChange={(e) => setData('category_id', e.target.value)}
                                className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                            >
                                <option value="">-- Choose Category --</option>
                                {categories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                        {cat.name}
                                    </option>
                                ))}
                            </select>
                            {errors.category_id && <p className="text-xs text-rose-500 mt-1">{errors.category_id}</p>}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Discount Type *</label>
                        <select
                            value={data.type}
                            onChange={(e) => setData('type', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        >
                            <option value="FIXED">Flat Amount (₹)</option>
                            <option value="PERCENT">Percentage (%)</option>
                        </select>
                        {errors.type && <p className="text-xs text-rose-500 mt-1">{errors.type}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                            {data.type === 'FIXED' ? 'Discount Amount (₹) *' : 'Discount Percentage (%) *'}
                        </label>
                        <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={data.value}
                            onChange={(e) => setData('value', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.value && <p className="text-xs text-rose-500 mt-1">{errors.value}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                            Minimum Purchase Amount (₹)
                        </label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={data.min_order_amount}
                            onChange={(e) => setData('min_order_amount', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.min_order_amount && <p className="text-xs text-rose-500 mt-1">{errors.min_order_amount}</p>}
                    </div>

                    {data.type === 'PERCENT' && (
                        <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                                Max Discount Cap (₹, optional)
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={data.max_discount_amount}
                                onChange={(e) => setData('max_discount_amount', e.target.value)}
                                className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                            />
                            {errors.max_discount_amount && <p className="text-xs text-rose-500 mt-1">{errors.max_discount_amount}</p>}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Badge Label (Optional)</label>
                        <input
                            type="text"
                            value={data.badge_text}
                            onChange={(e) => setData('badge_text', e.target.value)}
                            placeholder="e.g. ₹100 OFF"
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.badge_text && <p className="text-xs text-rose-500 mt-1">{errors.badge_text}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Starts At (Optional)</label>
                        <input
                            type="date"
                            value={data.starts_at}
                            onChange={(e) => setData('starts_at', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.starts_at && <p className="text-xs text-rose-500 mt-1">{errors.starts_at}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Expires At (Optional)</label>
                        <input
                            type="date"
                            value={data.expires_at}
                            onChange={(e) => setData('expires_at', e.target.value)}
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.expires_at && <p className="text-xs text-rose-500 mt-1">{errors.expires_at}</p>}
                    </div>

                    <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Description (Optional)</label>
                        <input
                            type="text"
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Short description shown at checkout"
                            className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white px-3.5 py-2 text-sm text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                        />
                        {errors.description && <p className="text-xs text-rose-500 mt-1">{errors.description}</p>}
                    </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={data.is_active}
                        onChange={(e) => setData('is_active', e.target.checked)}
                        className="rounded border-[#E6DFD3] accent-[#14532D] text-[#14532D] focus:ring-[#14532D]"
                    />
                    <span>Offer is active and auto-applies at checkout</span>
                </label>

                <div className="pt-2 flex items-center gap-3">
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#14532D] hover:bg-[#0D351D] text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isEditing ? 'Update Offer' : 'Create Offer'}</span>
                    </button>
                    <Link
                        href="/admin/offers"
                        className="px-4 py-2.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
                    >
                        Cancel
                    </Link>
                </div>
            </form>
        </AdminLayout>
    );
}

