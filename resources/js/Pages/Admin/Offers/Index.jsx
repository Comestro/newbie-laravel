import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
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
            action={
                <Link
                    href="/admin/offers/create"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-lg shadow-xs transition"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Offer</span>
                </Link>
            }
        >
            <Head title="Offers - Admin Console" />

            <div className="space-y-4">
                <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xs flex items-center justify-between">
                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        onSearch={handleSearch}
                        placeholder="Search offer title..."
                        className="w-full sm:w-72"
                    />
                </div>

                <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase">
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
                            <tbody className="divide-y divide-slate-100">
                                {offers?.data?.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="py-10 text-center text-slate-400">
                                            No offers found. Create your first automatic offer!
                                        </td>
                                    </tr>
                                ) : (
                                    offers.data.map((offer) => (
                                        <tr key={offer.id} className="hover:bg-slate-50/50 transition">
                                            <td className="py-3 px-4">
                                                <div className="font-semibold text-slate-800">{offer.title}</div>
                                                {offer.badge_text && (
                                                    <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-bold">
                                                        {offer.badge_text}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-slate-800">
                                                {offer.type === 'FIXED'
                                                    ? `₹${Number(offer.value).toLocaleString('en-IN')} OFF`
                                                    : `${Number(offer.value)}% OFF`}
                                                {offer.type === 'PERCENT' && offer.max_discount_amount && (
                                                    <span className="block text-[10px] text-slate-400 font-normal">
                                                        Max ₹{Number(offer.max_discount_amount).toLocaleString('en-IN')}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-slate-600">
                                                {AUDIENCE_LABELS[offer.audience] || offer.audience}
                                            </td>
                                            <td className="py-3 px-4 text-slate-600">
                                                {offer.scope === 'CATEGORY'
                                                    ? `Category: ${offer.category?.name || 'Selected'}`
                                                    : 'All Products'}
                                            </td>
                                            <td className="py-3 px-4 text-slate-600">
                                                ₹{Number(offer.min_order_amount || 0).toLocaleString('en-IN')}
                                            </td>
                                            <td className="py-3 px-4 text-slate-500">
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
                                                        className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                                                        title="Edit"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(offer)}
                                                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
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

