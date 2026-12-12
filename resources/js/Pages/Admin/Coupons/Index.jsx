import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import HeaderActionButton from '../../../Components/Portal/HeaderActionButton';
import SearchBar from '../../../Components/SearchBar';
import ConfirmModal from '../../../Components/ConfirmModal';
import StatusToggle from '../../../Components/StatusToggle';
import { Plus, Pencil, Trash2 } from 'lucide-react';

export default function Index({ coupons, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const handleSearch = (nextSearch) => {
        const query = nextSearch !== undefined ? nextSearch : search;
        router.get('/admin/coupons', query ? { search: query } : {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const toggleActive = (id) => {
        router.post(`/admin/coupons/${id}/toggle-active`, {}, { preserveScroll: true });
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) return;
        setDeleting(true);
        router.delete(`/admin/coupons/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    return (
        <AdminLayout
            title="Coupons"
            subtitle="Create and manage discount promo codes for checkout"
            action={<HeaderActionButton href="/admin/coupons/create" icon={Plus} label="Add Coupon" />}
        >
            <Head title="Coupons - Admin Console" />

            <div className="space-y-4">
                {/* Search */}
                <div className="bg-[#FFFDF9] p-3.5 rounded-2xl border border-[#E6DFD3] shadow-xs flex items-center justify-between">
                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        onSearch={handleSearch}
                        placeholder="Search coupon code..."
                        className="w-full sm:w-72"
                    />
                </div>

                {/* Table */}
                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF7F2] border-b border-[#EFE9DE] text-[10px] font-bold text-stone-500 uppercase">
                                <tr>
                                    <th className="py-3 px-4">Code</th>
                                    <th className="py-3 px-4">Discount</th>
                                    <th className="py-3 px-4">Min Order</th>
                                    <th className="py-3 px-4">Usage</th>
                                    <th className="py-3 px-4">Expires</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE9DE]">
                                {coupons?.data?.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="py-10 text-center text-stone-400">
                                            No coupons found. Create your first promo code!
                                        </td>
                                    </tr>
                                ) : (
                                    coupons.data.map((coupon) => (
                                        <tr key={coupon.id} className="hover:bg-[#FAF7F2] transition">
                                            <td className="py-3 px-4 font-mono font-bold text-[#14532D]">
                                                {coupon.code}
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-stone-800">
                                                {coupon.type === 'FIXED'
                                                    ? `₹${Number(coupon.value)}`
                                                    : `${Number(coupon.value)}%`}
                                                {coupon.max_discount_amount && coupon.type === 'PERCENT' && (
                                                    <span className="text-[10px] text-stone-400 ml-1">
                                                        (max ₹{Number(coupon.max_discount_amount)})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600 tabular-nums">
                                                ₹{Number(coupon.min_order_amount || 0)}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600">
                                                {coupon.used_count} / {coupon.usage_limit ?? '∞'}
                                            </td>
                                            <td className="py-3 px-4 text-stone-500">
                                                {coupon.expires_at ? new Date(coupon.expires_at).toLocaleDateString() : 'Never'}
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="inline-flex items-center">
                                                    <StatusToggle
                                                        checked={Boolean(coupon.is_active)}
                                                        onChange={() => toggleActive(coupon.id)}
                                                        label={`Toggle coupon ${coupon.code} status`}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    <Link
                                                        href={`/admin/coupons/${coupon.id}/edit`}
                                                        className="inline-flex p-1.5 text-stone-400 hover:text-[#14532D] rounded-lg hover:bg-[#EDF5F0] transition"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(coupon)}
                                                        className="inline-flex p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer transition"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <ConfirmModal
                isOpen={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleConfirmDelete}
                loading={deleting}
                title="Delete Coupon"
                message={`Are you sure you want to delete coupon "${deleteTarget?.code}"?`}
                confirmText="Delete"
                variant="danger"
            />
        </AdminLayout>
    );
}

