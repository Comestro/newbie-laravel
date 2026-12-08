import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { Award, Eye, Plus, Users } from 'lucide-react';

export default function CustomerLoyaltyIndex({ config, levels = [], customers, filters = {}, overview = {} }) {
    const validTabs = ['overview', 'levels', 'progress'];
    const initialTab = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('tab')
        : 'overview';
    const [activeTab, setActiveTab] = useState(validTabs.includes(initialTab) ? initialTab : 'overview');
    const [search, setSearch] = useState(filters.search || '');

    const switchTab = (tabId) => {
        setActiveTab(tabId);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (tabId === 'overview') {
                url.searchParams.delete('tab');
            } else {
                url.searchParams.set('tab', tabId);
            }
            window.history.replaceState({}, '', url.toString());
        }
    };

    const settingsForm = useForm({
        shopping_levels_enabled: true,
        level_up_rewards_enabled: Boolean(config?.level_up_rewards_enabled ?? true),
        milestone_rewards_enabled: false,
    });

    const [showLevelModal, setShowLevelModal] = useState(false);
    const [editingLevelId, setEditingLevelId] = useState(null);
    const levelForm = useForm({
        name: '',
        minimum_lifetime_spending: '',
        reward_points: 0,
        reward_enabled: true,
        badge_color: '#7c3aed',
        sort_order: 0,
        is_active: true,
    });

    const saveSettings = (e) => {
        e.preventDefault();
        settingsForm.post('/admin/customer-loyalty/settings', { preserveScroll: true });
    };

    const closeLevelModal = () => {
        setShowLevelModal(false);
        setEditingLevelId(null);
        levelForm.reset();
        levelForm.clearErrors();
    };

    const startCreateLevel = () => {
        setEditingLevelId(null);
        levelForm.reset();
        levelForm.clearErrors();
        setShowLevelModal(true);
    };

    const submitLevel = (e) => {
        e.preventDefault();
        if (editingLevelId) {
            levelForm.put(`/admin/customer-loyalty/levels/${editingLevelId}`, {
                preserveScroll: true,
                onSuccess: closeLevelModal,
            });
        } else {
            levelForm.post('/admin/customer-loyalty/levels', {
                preserveScroll: true,
                onSuccess: closeLevelModal,
            });
        }
    };

    const startEditLevel = (lvl) => {
        setEditingLevelId(lvl.id);
        levelForm.clearErrors();
        levelForm.setData({
            name: lvl.name,
            minimum_lifetime_spending: lvl.minimum_lifetime_spending,
            reward_points: lvl.reward_points,
            reward_enabled: Boolean(lvl.reward_enabled),
            badge_color: lvl.badge_color || '#7c3aed',
            sort_order: lvl.sort_order ?? 0,
            is_active: Boolean(lvl.is_active),
        });
        setShowLevelModal(true);
    };

    const handleSearch = (e) => {
        e.preventDefault();
        router.get('/admin/customer-loyalty', { tab: 'progress', search }, { preserveState: true, preserveScroll: true });
    };

    const tabs = [
        { id: 'overview', label: 'Overview' },
        { id: 'levels', label: `Shopping Levels (${levels.length})` },
        { id: 'progress', label: 'Customer Progress' },
    ];

    return (
        <AdminLayout
            title="Shopping Levels"
            subtitle="Manage customer shopping levels (Bronze, Silver, Gold) and level-up loyalty point rewards"
        >
            <Head title="Shopping Levels - Admin Console" />

            <div className="space-y-6">
                {/* Level-Up Reward Toggle */}
                <form onSubmit={saveSettings} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
                    <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={settingsForm.data.level_up_rewards_enabled}
                            onChange={(e) => settingsForm.setData('level_up_rewards_enabled', e.target.checked)}
                            className="rounded accent-purple-600"
                        />
                        <span>Award Loyalty Points on Level-Up</span>
                    </label>
                    <button
                        type="submit"
                        disabled={settingsForm.processing}
                        className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                        {settingsForm.processing ? 'Saving...' : 'Save'}
                    </button>
                </form>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => switchTab(tab.id)}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                                activeTab === tab.id
                                    ? 'bg-purple-600 text-white shadow-xs'
                                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* 1. OVERVIEW */}
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs">
                                <p className="text-[11px] font-bold uppercase text-slate-400">Customers</p>
                                <p className="text-2xl font-black text-slate-900 mt-1">{overview.total_customers || 0}</p>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs">
                                <p className="text-[11px] font-bold uppercase text-slate-400">Lifetime Shopping</p>
                                <p className="text-2xl font-black text-purple-700 mt-1">₹{Number(overview.total_lifetime_shopping || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs">
                                <p className="text-[11px] font-bold uppercase text-slate-400">Level-Up Points Issued</p>
                                <p className="text-2xl font-black text-emerald-600 mt-1">{Number(overview.total_level_up_points || 0).toLocaleString()} pts</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs space-y-3">
                                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <Users className="w-4 h-4 text-purple-600" />
                                    <span>Customers by Level</span>
                                </h3>
                                {(overview.customers_by_level || []).length === 0 ? (
                                    <p className="text-xs text-slate-400">No levels configured yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {overview.customers_by_level.map((row) => (
                                            <div key={row.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50">
                                                <span className="inline-flex items-center gap-2 font-bold text-slate-800">
                                                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: row.badge_color || '#7c3aed' }} />
                                                    {row.name}
                                                </span>
                                                <span className="font-bold text-slate-600">{row.count}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs space-y-3">
                                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <Award className="w-4 h-4 text-purple-600" />
                                    <span>Recent Level Upgrades</span>
                                </h3>
                                {(overview.recent_upgrades || []).length === 0 ? (
                                    <p className="text-xs text-slate-400">No level upgrades yet.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {overview.recent_upgrades.map((u) => (
                                            <div key={u.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50">
                                                <div>
                                                    <p className="font-bold text-slate-800">{u.user?.name}</p>
                                                    <p className="text-[11px] text-slate-500">Reached {u.level?.name}</p>
                                                </div>
                                                <span className="font-bold text-emerald-600">+{u.reward_points_awarded} pts</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. LEVELS & LEVEL REWARDS */}
                {activeTab === 'levels' && (
                    <div className="space-y-4">
                        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs overflow-x-auto">
                            <div className="flex items-center justify-between gap-3 mb-4">
                                <h3 className="text-sm font-bold text-slate-900">Shopping Levels</h3>
                                <button
                                    type="button"
                                    onClick={startCreateLevel}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Add Level</span>
                                </button>
                            </div>
                            <table className="w-full text-xs text-left">
                                <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
                                    <tr>
                                        <th className="py-2.5 pr-3">Level</th>
                                        <th className="py-2.5 px-3">Min Shopping</th>
                                        <th className="py-2.5 px-3">Level-Up Points</th>
                                        <th className="py-2.5 px-3">Status</th>
                                        <th className="py-2.5 pl-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {levels.map((lvl) => (
                                        <tr key={lvl.id}>
                                            <td className="py-3 pr-3 font-bold text-slate-900">
                                                <span className="inline-flex items-center gap-2">
                                                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: lvl.badge_color }} />
                                                    {lvl.name}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 font-semibold">₹{Number(lvl.minimum_lifetime_spending).toLocaleString()}</td>
                                            <td className="py-3 px-3">
                                                {lvl.reward_enabled ? (
                                                    <span className="font-bold text-emerald-600">{lvl.reward_points} pts</span>
                                                ) : (
                                                    <span className="text-slate-400">Off</span>
                                                )}
                                            </td>
                                            <td className="py-3 px-3">
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/customer-loyalty/levels/${lvl.id}/toggle`, {}, { preserveScroll: true })}
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                                                        lvl.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                                                    }`}
                                                >
                                                    {lvl.is_active ? 'Active' : 'Inactive'}
                                                </button>
                                            </td>
                                            <td className="py-3 pl-3 text-right space-x-2">
                                                <button type="button" onClick={() => startEditLevel(lvl)} className="text-purple-600 hover:underline font-semibold cursor-pointer">
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => router.delete(`/admin/customer-loyalty/levels/${lvl.id}`, { preserveScroll: true })}
                                                    className="text-rose-600 hover:underline font-semibold cursor-pointer"
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                    {levels.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="py-6 text-center text-slate-400">No shopping levels configured yet.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {showLevelModal && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                                <form onSubmit={submitLevel} className="w-full max-w-md bg-white rounded-2xl border border-slate-100 p-5 shadow-xl space-y-3.5">
                                    <h3 className="text-sm font-bold text-slate-900">
                                        {editingLevelId ? 'Edit Shopping Level' : 'Create Shopping Level'}
                                    </h3>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Level Name</label>
                                        <input
                                            type="text"
                                            value={levelForm.data.name}
                                            onChange={(e) => levelForm.setData('name', e.target.value)}
                                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                            required
                                        />
                                        {levelForm.errors.name && <p className="text-[11px] text-rose-600 mt-1">{levelForm.errors.name}</p>}
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Min Shopping (₹)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={levelForm.data.minimum_lifetime_spending}
                                                onChange={(e) => levelForm.setData('minimum_lifetime_spending', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                                required
                                            />
                                            {levelForm.errors.minimum_lifetime_spending && <p className="text-[11px] text-rose-600 mt-1">{levelForm.errors.minimum_lifetime_spending}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Level-Up Points</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={levelForm.data.reward_points}
                                                onChange={(e) => levelForm.setData('reward_points', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Color</label>
                                            <input
                                                type="color"
                                                value={levelForm.data.badge_color}
                                                onChange={(e) => levelForm.setData('badge_color', e.target.value)}
                                                className="w-full h-9 rounded-xl border border-slate-200 p-1 cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Sort Order</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={levelForm.data.sort_order}
                                                onChange={(e) => levelForm.setData('sort_order', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4 text-xs">
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={levelForm.data.is_active}
                                                onChange={(e) => levelForm.setData('is_active', e.target.checked)}
                                                className="rounded accent-purple-600"
                                            />
                                            <span>Active</span>
                                        </label>
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={levelForm.data.reward_enabled}
                                                onChange={(e) => levelForm.setData('reward_enabled', e.target.checked)}
                                                className="rounded accent-purple-600"
                                            />
                                            <span>Give Points</span>
                                        </label>
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        <button
                                            type="submit"
                                            disabled={levelForm.processing}
                                            className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
                                        >
                                            {editingLevelId ? 'Update Level' : 'Create Level'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={closeLevelModal}
                                            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                )}

                {/* 3. CUSTOMER PROGRESS */}
                {activeTab === 'progress' && (
                    <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs space-y-4">
                        <form onSubmit={handleSearch} className="flex gap-2 max-w-md">
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search customer name, email, or phone..."
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                            />
                            <button type="submit" className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer">
                                Search
                            </button>
                        </form>

                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-100">
                                    <tr>
                                        <th className="py-2.5 pr-3">Customer</th>
                                        <th className="py-2.5 px-3">Lifetime Shopping</th>
                                        <th className="py-2.5 px-3">Current Level</th>
                                        <th className="py-2.5 px-3">Points Wallet</th>
                                        <th className="py-2.5 pl-3 text-right">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(customers?.data || []).map((c) => (
                                        <tr key={c.id}>
                                            <td className="py-3 pr-3">
                                                <p className="font-bold text-slate-900">{c.name}</p>
                                                <p className="text-[11px] text-slate-400">{c.email}</p>
                                            </td>
                                            <td className="py-3 px-3 font-bold text-purple-700">₹{Number(c.lifetime_eligible_spending || 0).toLocaleString()}</td>
                                            <td className="py-3 px-3">
                                                {c.current_loyalty_level ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800">
                                                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.current_loyalty_level.badge_color }} />
                                                        {c.current_loyalty_level.name}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-400">No Level</span>
                                                )}
                                            </td>
                                            <td className="py-3 px-3 font-bold text-amber-700">{Number(c.loyalty_points || 0).toLocaleString()} pts</td>
                                            <td className="py-3 pl-3 text-right">
                                                <Link
                                                    href={`/admin/customer-loyalty/customers/${c.id}`}
                                                    className="inline-flex items-center gap-1 text-purple-600 hover:underline font-bold"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span>View Progress</span>
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {showLevelModal && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                                <form onSubmit={submitLevel} className="w-full max-w-md bg-white rounded-2xl border border-slate-100 p-5 shadow-xl space-y-3.5">
                                    <h3 className="text-sm font-bold text-slate-900">
                                        {editingLevelId ? 'Edit Shopping Level' : 'Create Shopping Level'}
                                    </h3>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Level Name</label>
                                        <input
                                            type="text"
                                            value={levelForm.data.name}
                                            onChange={(e) => levelForm.setData('name', e.target.value)}
                                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                            required
                                        />
                                        {levelForm.errors.name && <p className="text-[11px] text-rose-600 mt-1">{levelForm.errors.name}</p>}
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Min Shopping (₹)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={levelForm.data.minimum_lifetime_spending}
                                                onChange={(e) => levelForm.setData('minimum_lifetime_spending', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                                required
                                            />
                                            {levelForm.errors.minimum_lifetime_spending && <p className="text-[11px] text-rose-600 mt-1">{levelForm.errors.minimum_lifetime_spending}</p>}
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Level-Up Points</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={levelForm.data.reward_points}
                                                onChange={(e) => levelForm.setData('reward_points', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Color</label>
                                            <input
                                                type="color"
                                                value={levelForm.data.badge_color}
                                                onChange={(e) => levelForm.setData('badge_color', e.target.value)}
                                                className="w-full h-9 rounded-xl border border-slate-200 p-1 cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Sort Order</label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={levelForm.data.sort_order}
                                                onChange={(e) => levelForm.setData('sort_order', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4 text-xs">
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={levelForm.data.is_active}
                                                onChange={(e) => levelForm.setData('is_active', e.target.checked)}
                                                className="rounded accent-purple-600"
                                            />
                                            <span>Active</span>
                                        </label>
                                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={levelForm.data.reward_enabled}
                                                onChange={(e) => levelForm.setData('reward_enabled', e.target.checked)}
                                                className="rounded accent-purple-600"
                                            />
                                            <span>Give Points</span>
                                        </label>
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        <button
                                            type="submit"
                                            disabled={levelForm.processing}
                                            className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
                                        >
                                            {editingLevelId ? 'Update Level' : 'Create Level'}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={closeLevelModal}
                                            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
