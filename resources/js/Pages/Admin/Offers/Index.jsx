import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import HeaderActionButton from '../../../Components/Portal/HeaderActionButton';
import SearchBar from '../../../Components/SearchBar';
import ConfirmModal from '../../../Components/ConfirmModal';
import StatusToggle from '../../../Components/StatusToggle';
import { Plus, Pencil, Trash2 } from 'lucide-react';

const AUDIENCE_LABELS = {
    ALL: 'All Users',
    NEW_USERS: 'New Users (First Order)',
    CUSTOMERS: 'Customers Only',
    RETAILERS: 'Retailers Only',
};

export default function Index({ offers, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const handleSearch = (nextSearch) => {
        const query = nextSearch !== undefined ? nextSearch : search;
        router.get('/admin/offers', query ? { search: query } : {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const toggleActive = (id) => {
        router.post(`/admin/offers/${id}/toggle-active`, {}, { preserveScroll: true });
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) return;
        setDeleting(true);
        router.delete(`/admin/offers/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    return (
        <AdminLayout
            title="Offers"
            subtitle="Create automatic store, new-user, and category discounts"
            action={<HeaderActionButton href="/admin/offers/create" icon={Plus} label="Add Offer" />}
        >
            <Head title="Offers - Admin Console" />

            <div className="space-y-4">
                <div className="bg-[#FFFDF9] p-3.5 rounded-2xl border border-[#E6DFD3] shadow-xs flex items-center justify-between">
                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        onSearch={handleSearch}
                        placeholder="Search offer title..."
                        className="w-full sm:w-72"
                    />
                </div>

                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF7F2] border-b border-[#EFE9DE] text-[10px] font-bold text-stone-500 uppercase">
                                <tr>
                                    <th className="py-3 px-4">Offer</th>
                                    <th className="py-3 px-4">Discount</th>
                                    <th className="py-3 px-4">Audience</th>
                                    <th className="py-3 px-4">Applies To</th>
                                    <th className="py-3 px-4">Min Order</th>
                                    <th className="py-3 px-4">Validity</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE9DE]">
                                {offers?.data?.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="py-10 text-center text-stone-400">
                                            No offers found. Create your first automatic offer!
                                        </td>
                                    </tr>
                                ) : (
                                    offers.data.map((offer) => (
                                        <tr key={offer.id} className="hover:bg-[#FAF7F2] transition">
                                            <td className="py-3 px-4">
                                                <div className="font-semibold text-stone-900">{offer.title}</div>
                                                {offer.badge_text && (
                                                    <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] text-[10px] font-bold">
                                                        {offer.badge_text}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-stone-900 tabular-nums">
                                                {offer.type === 'FIXED'
                                                    ? `₹${Number(offer.value).toLocaleString('en-IN')} OFF`
                                                    : `${Number(offer.value)}% OFF`}
                                                {offer.type === 'PERCENT' && offer.max_discount_amount && (
                                                    <span className="block text-[10px] text-stone-400 font-normal">
                                                        Max ₹{Number(offer.max_discount_amount).toLocaleString('en-IN')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600">
                                                {AUDIENCE_LABELS[offer.audience] || offer.audience}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600">
                                                {offer.scope === 'CATEGORY'
                                                    ? `Category: ${offer.category?.name || 'Selected'}`
                                                    : 'All Products'}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600 tabular-nums">
                                                ₹{Number(offer.min_order_amount || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-3 px-4 text-stone-500">
                                                {offer.expires_at
                                                    ? new Date(offer.expires_at).toLocaleDateString('en-IN')
                                                    : 'No expiry'}
                                            </td>
                                            <td className="py-3 px-4">
                                                <StatusToggle
                                                    checked={offer.is_active}
                                                    onChange={() => toggleActive(offer.id)}
                                                    label={`Toggle ${offer.title}`}
                                                />
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Link
                                                        href={`/admin/offers/${offer.id}/edit`}
                                                        className="p-1.5 text-stone-500 hover:text-[#14532D] hover:bg-[#EDF5F0] rounded-lg transition"
                                                        title="Edit"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(offer)}
                                                        className="p-1.5 text-stone-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                                        title="Delete"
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
                title="Delete Offer"
                message={`Are you sure you want to delete "${deleteTarget?.title}"?`}
                confirmText="Delete"
                onConfirm={handleConfirmDelete}
                onClose={() => setDeleteTarget(null)}
                loading={deleting}
            />
        </AdminLayout>
    );
}

