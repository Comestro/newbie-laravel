import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { ArrowLeft, Check, Eye, EyeOff, Save, Shield } from 'lucide-react';

function PasswordField({ label, value, onChange, visible, onToggle, error, toggleLabel }) {
    return (
        <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
            <div className="relative">
                <input
                    type={visible ? 'text' : 'password'}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 pr-10 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                />
                <button
                    type="button"
                    onClick={onToggle}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={toggleLabel}
                >
                    {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
            </div>
            {error && <p className="text-xs text-rose-500 mt-1">{error}</p>}
        </div>
    );
}

export default function Form({ staff = null, availableModules = {} }) {
    const isEdit = Boolean(staff?.id);
    const moduleEntries = Object.entries(availableModules);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const { data, setData, post, put, processing, errors } = useForm({
        name: staff?.name || '',
        email: staff?.email || '',
        phone: staff?.phone || '',
        password: '',
        password_confirmation: '',
        is_active: staff?.is_active ?? true,
        staff_permissions: Array.isArray(staff?.staff_permissions) ? staff.staff_permissions : [],
    });

    const toggleModule = (key) => {
        const exists = data.staff_permissions.includes(key);
        setData(
            'staff_permissions',
            exists
                ? data.staff_permissions.filter((m) => m !== key)
                : [...data.staff_permissions, key]
        );
    };

    const selectAll = () => setData('staff_permissions', moduleEntries.map(([key]) => key));
    const clearAll = () => setData('staff_permissions', []);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (isEdit) {
            put(`/admin/staff/${staff.id}`);
        } else {
            post('/admin/staff');
        }
    };

    return (
        <AdminLayout
            title={isEdit ? `Edit Staff: ${staff.name}` : 'Add New Staff Member'}
            subtitle="Set account credentials and select which admin modules this staff member can access"
            action={
                <Link
                    href="/admin/staff"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Staff</span>
                </Link>
            }
        >
            <Head title={`${isEdit ? 'Edit Staff' : 'Add Staff'} - Admin Console`} />

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-xs space-y-4">
                    <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                        Staff Account Details
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 capitalize"
                            />
                            {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            />
                            {errors.email && <p className="text-xs text-rose-500 mt-1">{errors.email}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
                            <input
                                type="tel"
                                inputMode="numeric"
                                maxLength={10}
                                value={data.phone}
                                onChange={(e) => setData('phone', e.target.value)}
                                placeholder="10-digit mobile number"
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            />
                            {errors.phone && <p className="text-xs text-rose-500 mt-1">{errors.phone}</p>}
                        </div>

                        <div className="flex items-end pb-1">
                            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 w-full cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="rounded accent-purple-600"
                                />
                                <span className="text-xs font-bold text-slate-800">Account Active</span>
                            </label>
                        </div>

                        <PasswordField
                            label={isEdit ? 'New Password (leave blank to keep current)' : 'Password'}
                            value={data.password}
                            onChange={(val) => setData('password', val)}
                            visible={showPassword}
                            onToggle={() => setShowPassword((prev) => !prev)}
                            error={errors.password}
                            toggleLabel={showPassword ? 'Hide password' : 'Show password'}
                        />

                        <PasswordField
                            label="Confirm Password"
                            value={data.password_confirmation}
                            onChange={(val) => setData('password_confirmation', val)}
                            visible={showConfirmPassword}
                            onToggle={() => setShowConfirmPassword((prev) => !prev)}
                            toggleLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        />
                    </div>
                </div>

                {/* Module Permissions */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-purple-600" />
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Module &amp; Feature Access</h2>
                                <p className="text-[11px] text-slate-400">
                                    Select which sections of the admin panel this staff member can view and manage
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={selectAll}
                                className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 text-[11px] font-semibold hover:bg-purple-100 transition cursor-pointer"
                            >
                                Select All
                            </button>
                            <button
                                type="button"
                                onClick={clearAll}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold hover:bg-slate-200 transition cursor-pointer"
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {moduleEntries.map(([key, meta]) => {
                            const checked = data.staff_permissions.includes(key);
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => toggleModule(key)}
                                    className={`text-left p-3.5 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
                                        checked
                                            ? 'bg-purple-50/70 border-purple-400 shadow-2xs'
                                            : 'bg-white border-slate-200/80 hover:border-slate-300'
                                    }`}
                                >
                                    <span
                                        className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition ${
                                            checked
                                                ? 'bg-purple-600 border-purple-600 text-white'
                                                : 'bg-white border-slate-300'
                                        }`}
                                    >
                                        {checked && <Check className="w-3 h-3" />}
                                    </span>
                                    <div>
                                        <span className="text-xs font-bold text-slate-900 block">{meta.label}</span>
                                        <span className="text-[11px] text-slate-500 leading-snug block mt-0.5">
                                            {meta.description}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                    {errors.staff_permissions && (
                        <p className="text-xs text-rose-500">{errors.staff_permissions}</p>
                    )}
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white px-6 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                        <Save className="w-4 h-4" />
                        <span>{processing ? 'Saving...' : isEdit ? 'Update Staff' : 'Create Staff'}</span>
                    </button>
                </div>
            </form>
        </AdminLayout>
    );
}

