import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '../../Layouts/AdminLayout';
import SearchBar from '../../Components/SearchBar';
import StatusToggle from '../../Components/StatusToggle';
import { Eye } from 'lucide-react';

export default function Customers({ customers, filters = {} }) {
    const [search, setSearch] = useState(filters.search || '');

    const applyFilters = (newFilters = {}) => {
        const query = {
            search: newFilters.search !== undefined ? newFilters.search : search,
        };
        Object.keys(query).forEach((k) => !query[k] && delete query[k]);
        router.get('/admin/customers', query, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleSearch = (nextSearch) => {
        applyFilters({ search: nextSearch !== undefined ? nextSearch : search });
    };

    const toggleActive = (id) => {
        router.post(`/admin/customers/${id}/toggle-active`, {}, { preserveScroll: true });
    };

    return (
        <AdminLayout title="Customers Directory" subtitle="Manage registered retail customers and accounts">
            <Head title="Customers - Admin Console" />

            <div className="space-y-4">
                {/* Search Bar */}
                <div className="bg-[#FFFDF9] p-3.5 rounded-2xl border border-[#E6DFD3] shadow-xs">
                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        onSearch={handleSearch}
                        placeholder="Search customer name, email, or phone..."
                        className="w-full sm:w-80"
                    />
                </div>

                {/* Table */}
                <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF7F2] border-b border-[#EFE9DE] text-[10px] font-bold text-stone-500 uppercase">
                                <tr>
                                    <th className="py-3 px-4">Name</th>
                                    <th className="py-3 px-4">Email</th>
                                    <th className="py-3 px-4">Phone</th>
                                    <th className="py-3 px-4 text-center">Account Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EFE9DE]">
                                {customers?.data?.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="py-10 text-center text-stone-400">
                                            No customers found.
                                        </td>
                                    </tr>
                                ) : (
                                    customers.data.map((user) => (
                                        <tr key={user.id} className="hover:bg-[#FAF7F2] transition">
                                            <td className="py-3 px-4 font-bold text-stone-900">
                                                {user.name}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600">
                                                {user.email}
                                            </td>
                                            <td className="py-3 px-4 text-stone-600">
                                                {user.phone || 'N/A'}
                                            </td>
                                            <td className="py-3 px-4 text-center">
                                                <div className="inline-flex items-center justify-center">
                                                    <StatusToggle
                                                        checked={Boolean(user.is_active)}
                                                        onChange={() => toggleActive(user.id)}
                                                        label={`Toggle ${user.name} account status`}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <Link
                                                    href={route('admin.customers.show', user.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#14532D] bg-[#EDF5F0] hover:bg-[#D5E8DC] rounded-lg transition"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span>View</span>
                                                </Link>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {customers?.links && customers.links.length > 3 && (
                        <div className="p-3 border-t border-[#EFE9DE] flex justify-center gap-1">
                            {customers.links.map((link, i) => (
                                <Link
                                    key={i}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-2.5 py-1 text-xs rounded-lg border ${
                                        link.active ? 'bg-[#14532D] text-white border-[#14532D]' : 'bg-white text-stone-600 border-[#E6DFD3]'
                                    } ${!link.url ? 'opacity-40' : ''}`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
