import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import HeaderActionButton from '../../../Components/Portal/HeaderActionButton';
import ConfirmModal from '../../../Components/ConfirmModal';
import SearchBar from '../../../Components/SearchBar';
import StatusToggle from '../../../Components/StatusToggle';
import { Pencil, Plus, Trash2, UserCog } from 'lucide-react';

export default function Index({ staffMembers = [], availableModules = {}, filters = {} }) {
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [search, setSearch] = useState(filters.search || '');

    const handleSearch = (nextSearch) => {
        const query = { search: nextSearch !== undefined ? nextSearch : search };
        if (!query.search) delete query.search;
        router.get('/admin/staff', query, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleToggleActive = (staff) => {
        router.post(`/admin/staff/${staff.id}/toggle-active`, {}, { preserveScroll: true });
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/admin/staff/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    return (
        <AdminLayout
            title="Staff Management"
            subtitle="Add staff members and control which admin modules each staff member can access"
            action={<HeaderActionButton href="/admin/staff/create" icon={Plus} label="Add Staff" />}
        >
            <Head title="Staff Management - Admin Console" />

            <div className="space-y-4">
                <div className="bg-white p-3.5 rounded-xl border border-slate-200">
                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        onSearch={handleSearch}
                        placeholder="Search staff name, email, or phone..."
                        className="w-full sm:w-80"
                    />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {staffMembers.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-12 h-12 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-3">
                            <UserCog className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-sm text-slate-800">
                            {filters.search ? 'No staff members match your search' : 'No staff members added yet'}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                            {filters.search
                                ? 'Try a different name, email, or phone number.'
                                : 'Create a staff account and assign only the modules they need.'}
                        </p>
                        {!filters.search && (
                            <Link
                                href="/admin/staff/create"
                                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-brand-700 hover:bg-brand-800 text-white font-semibold rounded-xl text-xs transition"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add First Staff Member</span>
                            </Link>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    <th className="px-4 py-3">Staff Member</th>
                                    <th className="px-4 py-3">Module Access</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {staffMembers.map((staff) => {
                                    const perms = Array.isArray(staff.staff_permissions) ? staff.staff_permissions : [];
                                    return (
                                        <tr key={staff.id} className="hover:bg-slate-50/50 transition">
                                            <td className="px-4 py-3.5 align-top">
                                                <div className="font-bold text-slate-900">{staff.name}</div>
                                                <div className="text-[11px] text-slate-500">{staff.email}</div>
                                                {staff.phone && (
                                                    <div className="text-[11px] text-slate-400 mt-0.5">{staff.phone}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 align-top">
                                                {perms.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5 max-w-md">
                                                        {perms.map((key) => (
                                                            <span
                                                                key={key}
                                                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-brand-50 text-brand-800 border border-brand-100 text-[10px] font-semibold"
                                                            >
                                                                {availableModules[key]?.label || key}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400">No modules assigned</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 align-top">
                                                <StatusToggle
                                                    checked={Boolean(staff.is_active)}
                                                    onChange={() => handleToggleActive(staff)}
                                                    label={`Toggle ${staff.name} account status`}
                                                />
                                            </td>
                                            <td className="px-4 py-3.5 align-top text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Link
                                                        href={`/admin/staff/${staff.id}/edit`}
                                                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-brand-800 hover:border-brand-200 hover:bg-brand-50 transition"
                                                        title="Edit staff & permissions"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(staff)}
                                                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition cursor-pointer"
                                                        title="Remove staff"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            </div>

            <ConfirmModal
                isOpen={Boolean(deleteTarget)}
                title="Remove Staff Member"
                message={`Are you sure you want to remove ${deleteTarget?.name || 'this staff member'}? They will immediately lose admin panel access.`}
                confirmText="Remove"
                onConfirm={handleDelete}
                onClose={() => setDeleteTarget(null)}
            />
        </AdminLayout>
    );
}

