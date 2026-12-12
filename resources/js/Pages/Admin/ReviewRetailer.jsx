import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import HeaderActionButton from '../../Components/Portal/HeaderActionButton';
import ConfirmModal from '../../Components/ConfirmModal';
import SearchBar from '../../Components/SearchBar';
import StatusToggle from '../../Components/StatusToggle';
import { CheckCircle2, Eye, Plus } from 'lucide-react';

export default function ReviewRetailer({ requests = [], currentStatus = 'ALL', filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');
    const [confirmApprove, setConfirmApprove] = useState({
        isOpen: false,
        userId: null,
        loading: false,
    });

    const applyFilter = (nextStatus = currentStatus, nextSearch = search) => {
        const params = {};
        if (nextStatus && nextStatus !== 'ALL') params.status = nextStatus;
        if (nextSearch && nextSearch.trim()) params.search = nextSearch.trim();
        router.get(route('admin.reviewretailer'), params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleFilter = (status) => {
        applyFilter(status, search);
    };

    const toggleAccountStatus = (userId) => {
        router.post(route('admin.customers.toggle-active', userId), {}, { preserveScroll: true });
    };

    const handleApprove = (userId) => {
        setConfirmApprove({
            isOpen: true,
            userId,
            loading: false,
        });
    };

    const executeApprove = () => {
        if (!confirmApprove.userId) return;
        setConfirmApprove((prev) => ({ ...prev, loading: true }));
        router.post(`/admin/review-retailer/${confirmApprove.userId}/approve`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmApprove({ isOpen: false, userId: null, loading: false });
            },
            onError: () => {
                setConfirmApprove((prev) => ({ ...prev, loading: false }));
            },
        });
    };

    return (
        <AdminLayout
            title="Retailer KYC Reviews"
            subtitle="Verify store credentials and identity documents"
            action={<HeaderActionButton href="/admin/review-retailer/create" icon={Plus} label="Add Retailer" />}
        >
            <Head title="Retailer KYC - Admin Console" />

            <div className="space-y-4">
                {/* Tabs & Search */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-2 overflow-x-auto flex-nowrap whitespace-nowrap pb-1 sm:pb-0">
                    <button
                        type="button"
                        onClick={() => handleFilter('ALL')}
                        className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            currentStatus === 'ALL'
                                ? 'bg-[#14532D] text-white shadow-xs'
                                : 'bg-[#FFFDF9] border border-[#E6DFD3] text-stone-600 hover:bg-[#FAF7F2]'
                        }`}
                    >
                        All
                    </button>
                    <button
                        type="button"
                        onClick={() => handleFilter('PENDING')}
                        className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            currentStatus === 'PENDING'
                                ? 'bg-[#14532D] text-white shadow-xs'
                                : 'bg-[#FFFDF9] border border-[#E6DFD3] text-stone-600 hover:bg-[#FAF7F2]'
                        }`}
                    >
                        Pending Requests
                    </button>
                    <button
                        type="button"
                        onClick={() => handleFilter('VERIFIED')}
                        className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            currentStatus === 'VERIFIED'
                                ? 'bg-[#14532D] text-white shadow-xs'
                                : 'bg-[#FFFDF9] border border-[#E6DFD3] text-stone-600 hover:bg-[#FAF7F2]'
                        }`}
                    >
                        Approved Retailers
                    </button>
                    <button
                        type="button"
                        onClick={() => handleFilter('REJECTED')}
                        className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                            currentStatus === 'REJECTED'
                                ? 'bg-[#14532D] text-white shadow-xs'
                                : 'bg-[#FFFDF9] border border-[#E6DFD3] text-stone-600 hover:bg-[#FAF7F2]'
                        }`}
                    >
                        Rejected
                    </button>
                </div>

                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        onSearch={(q) => applyFilter(currentStatus, q)}
                        placeholder="Search name, shop, email, phone or GST..."
                        className="w-full sm:w-80"
                        inputClassName="py-2 text-stone-800"
                    />
                </div>

                {/* Table */}
                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF7F2] border-b border-[#EFE9DE] text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                                <tr>
                                    <th className="py-3 px-4">Applicant</th>
                                    <th className="py-3 px-4">Shop &amp; GSTIN</th>
                                    <th className="py-3 px-4">Email / Phone</th>
                                    <th className="py-3 px-4">Applied On</th>
                                    <th className="py-3 px-4">KYC Status</th>
                                    <th className="py-3 px-4 text-center">Account Status</th>
                                    <th className="py-3 px-4 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE9DE]">
                                {requests.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="py-10 text-center text-stone-400">
                                            No {currentStatus.toLowerCase()} KYC submissions.
                                        </td>
                                    </tr>
                                ) : (
                                    requests.map((u) => (
                                        <tr key={u.id} className="hover:bg-[#FAF7F2] transition">
                                            <td className="py-3 px-4 font-bold text-stone-900">
                                                {u.name}
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="font-semibold text-stone-800">{u.shop_name || 'N/A'}</div>
                                                <div className="text-[10px] text-stone-500 font-mono mt-0.5">
                                                    {u.gst_number ? `GSTIN: ${u.gst_number}` : 'No GSTIN'}
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-stone-600">
                                                <div>{u.email}</div>
                                                <div className="text-[10px] text-stone-400 font-mono">{u.phone || 'No phone'}</div>
                                            </td>
                                            <td className="py-3 px-4 text-stone-500 whitespace-nowrap">
                                                {u.created_at ? new Date(u.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                                            </td>
                                            <td className="py-3 px-4">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                                    u.apply_status === 'VERIFIED'
                                                        ? 'bg-[#EDF5F0] text-[#14532D] border-[#D5E8DC]'
                                                        : u.apply_status === 'REJECTED'
                                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                                }`}>
                                                    {u.apply_status || 'PENDING'}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-center">
                                                <div className="inline-flex items-center justify-center">
                                                    <StatusToggle
                                                        checked={Boolean(u.is_active)}
                                                        onChange={() => toggleAccountStatus(u.id)}
                                                        label={`Toggle ${u.name} account status`}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Link
                                                        href={route('admin.reviewretailer.show', u.id)}
                                                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-[#EDF5F0] hover:bg-[#DDECE2] border border-[#D5E8DC] rounded-lg transition"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                        <span>View</span>
                                                    </Link>
                                                    {u.apply_status !== 'VERIFIED' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleApprove(u.id)}
                                                            className="p-1.5 text-[#14532D] hover:bg-[#EDF5F0] rounded-lg transition cursor-pointer"
                                                            title="Approve"
                                                        >
                                                            <CheckCircle2 className="w-4 h-4" />
                                                        </button>
                                                    )}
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
                isOpen={confirmApprove.isOpen}
                title="Approve Retailer Application"
                message="Are you sure you want to approve this retailer account? They will be granted retailer pricing and catalog access."
                confirmText="Approve Application"
                variant="success"
                onConfirm={executeApprove}
                onClose={() => setConfirmApprove({ isOpen: false, userId: null, loading: false })}
                loading={confirmApprove.loading}
            />
        </AdminLayout>
    );
}
