import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import CategoryIcon from '../../../Components/CategoryIcon';
import { ArrowLeft, Save, PlusCircle, Edit3, Upload, X } from 'lucide-react';

export default function CategoryForm({ category = null, parentCategories = [] }) {
    const isEdit = Boolean(category?.id);
    const [imagePreview, setImagePreview] = useState(null);

    const isExistingImage = typeof category?.icon === 'string' && (category.icon.startsWith('http') || category.icon.startsWith('/'));

    const { data, setData, post, processing, errors } = useForm({
        _method: isEdit ? 'PUT' : undefined,
        parent_id: category?.parent_id || '',
        name: category?.name || '',
        slug: category?.slug || '',
        icon: isExistingImage ? '' : (category?.icon || ''),
        image_file: null,
        remove_icon: false,
        is_active: category ? Boolean(category.is_active) : true,
    });

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setData((prev) => ({
            ...prev,
            image_file: file,
            remove_icon: false,
        }));
        setImagePreview(URL.createObjectURL(file));
    };

    const handleRemoveIcon = () => {
        setImagePreview(null);
        setData((prev) => ({
            ...prev,
            icon: '',
            image_file: null,
            remove_icon: true,
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const url = isEdit
            ? route('admin.categories.update', category.id)
            : route('admin.categories.store');

        post(url, { forceFormData: true });
    };

    const previewIcon = imagePreview
        || (!data.remove_icon && data.icon ? data.icon : null)
        || (!data.remove_icon && isExistingImage ? category.icon : null);

    return (
        <AdminLayout
            title={isEdit ? `Edit Category: ${category.name}` : 'Create Category'}
            subtitle={isEdit ? 'Update category name, icon/image, and visibility' : 'Add a new catalog category for grouping and filtering products'}
            action={
                <Link
                    href={route('admin.categories.index')}
                    className="hidden sm:inline-flex text-xs font-semibold text-stone-500 hover:text-[#14532D] items-center gap-1"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Categories</span>
                </Link>
            }
        >
            <Head title={`${isEdit ? 'Edit ' + category.name : 'Create Category'} - Admin Console`} />

            <div className="max-w-xl">
                <form onSubmit={handleSubmit} className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-6 shadow-xs space-y-5">
                    <div className="flex items-center gap-2 pb-2.5 border-b border-[#EFE9DE] text-stone-900 font-display font-semibold text-base">
                        {isEdit ? <Edit3 className="w-4 h-4 text-[#14532D]" /> : <PlusCircle className="w-4 h-4 text-[#14532D]" />}
                        <span>{isEdit ? 'Edit Category Details' : 'New Category Details'}</span>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                                Parent Category <span className="text-stone-400 font-normal">(optional, leave empty for Main Category)</span>
                            </label>
                            <select
                                value={data.parent_id}
                                onChange={(e) => setData('parent_id', e.target.value)}
                                className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                            >
                                <option value="">None (Main Category)</option>
                                {parentCategories.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.path || p.name}
                                    </option>
                                ))}
                            </select>
                            {errors.parent_id && <p className="text-rose-500 text-[10px] mt-1">{errors.parent_id}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                                Category Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="e.g. Milk & Dairy, Bakery, Fresh Produce..."
                                className="w-full text-xs px-3 py-2.5 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                required
                                autoFocus
                            />
                            {errors.name && <p className="text-rose-500 text-[10px] mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1">
                                URL Slug <span className="text-stone-400 font-normal">(optional, auto-generated from name)</span>
                            </label>
                            <input
                                type="text"
                                value={data.slug}
                                onChange={(e) => setData('slug', e.target.value)}
                                placeholder="e.g. milk-and-dairy"
                                className="w-full text-xs px-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] focus:bg-white text-stone-900 font-mono text-[11px] focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                            />
                            {errors.slug && <p className="text-rose-500 text-[10px] mt-1">{errors.slug}</p>}
                        </div>

                        {/* Category Icon / Image */}
                        <div>
                            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                                Category Image / Icon <span className="text-stone-400 font-normal">(defaults to 📦)</span>
                            </label>
                            <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2]">
                                <div className="w-12 h-12 rounded-xl bg-white border border-[#E6DFD3] flex items-center justify-center shrink-0 overflow-hidden">
                                    <CategoryIcon icon={previewIcon} name={data.name} className="w-10 h-10" textClassName="text-2xl" />
                                </div>

                                <div className="flex-1 min-w-[180px] space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E6DFD3] hover:border-[#14532D] text-xs font-semibold text-stone-700 cursor-pointer transition">
                                            <Upload className="w-3.5 h-3.5 text-[#14532D]" />
                                            <span>Upload Image</span>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={handleFileChange}
                                                className="hidden"
                                            />
                                        </label>

                                        {previewIcon && (
                                            <button
                                                type="button"
                                                onClick={handleRemoveIcon}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                                <span>Reset to 📦</span>
                                            </button>
                                        )}
                                    </div>

                                    <input
                                        type="text"
                                        value={data.icon}
                                        onChange={(e) => {
                                            setImagePreview(null);
                                            setData((prev) => ({
                                                ...prev,
                                                icon: e.target.value,
                                                image_file: null,
                                                remove_icon: false,
                                            }));
                                        }}
                                        placeholder="Or paste an emoji / icon URL (optional)"
                                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[#E6DFD3] bg-white text-stone-900 focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] outline-none"
                                    />
                                </div>
                            </div>
                            {errors.image_file && <p className="text-rose-500 text-[10px] mt-1">{errors.image_file}</p>}
                            {errors.icon && <p className="text-rose-500 text-[10px] mt-1">{errors.icon}</p>}
                        </div>

                        <div className="pt-1">
                            <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="rounded accent-[#14532D] h-4 w-4"
                                />
                                <span>Active</span>
                            </label>
                        </div>
                    </div>

                    {/* Submit Actions */}
                    <div className="border-t border-[#EFE9DE] pt-5 flex items-center justify-end gap-3">
                        <Link
                            href={route('admin.categories.index')}
                            className="px-4 py-2 border border-[#E6DFD3] text-stone-600 hover:bg-[#F4EFE6] font-semibold text-xs rounded-xl transition"
                        >
                            Cancel
                        </Link>
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-5 py-2.5 bg-[#14532D] hover:bg-[#0D351D] text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                        >
                            <Save className="w-3.5 h-3.5" />
                            <span>{isEdit ? 'Save Changes' : 'Create Category'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </AdminLayout>
    );
}
