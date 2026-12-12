import React, { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ConfirmModal from '../../../Components/ConfirmModal';
import { Coins, Edit, Gift, Package, Plus, Save, Search, Sparkles, Trash2 } from 'lucide-react';

function InlineProductRow({ product, onDelete }) {
    const [price, setPrice] = useState(String(product.price ?? 0));
    const [minQty, setMinQty] = useState(String(product.default_min_qty ?? 1));
    const [unit, setUnit] = useState(String(product.unit ?? 'unit'));
    const [isActive, setIsActive] = useState(Boolean(product.is_active ?? product.status === 'active'));
    const [saving, setSaving] = useState(false);

    const isDirty =
        Number(price) !== Number(product.price ?? 0) ||
        Number(minQty) !== Number(product.default_min_qty ?? 1) ||
        unit !== (product.unit ?? 'unit') ||
        isActive !== Boolean(product.is_active ?? product.status === 'active');

    const handleQuickSave = () => {
        setSaving(true);
        router.patch(
            route('admin.products.quick-update', product.id),
            {
                price: Number(price) || 0,
                default_min_qty: Math.max(1, parseInt(minQty, 10) || 1),
                is_active: isActive,
                unit: unit.trim() || 'unit',
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    const handleToggleActive = () => {
        const nextActive = !isActive;
        setIsActive(nextActive);
        setSaving(true);
        router.patch(
            route('admin.products.quick-update', product.id),
            {
                price: Number(price) || 0,
                default_min_qty: Math.max(1, parseInt(minQty, 10) || 1),
                is_active: nextActive,
                unit: unit.trim() || 'unit',
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    return (
        <tr className="hover:bg-slate-50/70 transition">
            <td className="py-3 px-4">
                <div className="font-bold text-slate-900 text-sm">{product.name}</div>
                <div className="text-[11px] text-slate-500">
                    {product.sku || 'No SKU'} • {product.category?.name || 'Uncategorized'}
                </div>
            </td>
            <td className="py-3 px-4">
                <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-28 min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                    aria-label={`Unit for ${product.name}`}
                />
            </td>
            <td className="py-3 px-4">
                <div className="relative w-28">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">₹</span>
                    <input
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="w-full min-h-[40px] pl-6 pr-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                        aria-label={`Price for ${product.name}`}
                    />
                </div>
            </td>
            <td className="py-3 px-4">
                <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    className="w-20 min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                    aria-label={`Global MOQ for ${product.name}`}
                />
            </td>
            <td className="py-3 px-4">
                <button
                    type="button"
                    onClick={handleToggleActive}
                    disabled={saving}
                    className={`min-h-[36px] px-3 rounded-full text-xs font-bold border transition cursor-pointer ${
                        isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                >
                    {isActive ? 'Active' : 'Inactive'}
                </button>
            </td>
            <td className="py-3 px-4 text-right whitespace-nowrap">
                <div className="inline-flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleQuickSave}
                        disabled={saving || !isDirty}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                            isDirty
                                ? 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                    >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                    </button>
                    <Link
                        href={route('admin.products.edit', product.id)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                        title="Full Edit"
                    >
                        <Edit className="w-3.5 h-3.5" />
                    </Link>
                    <button
                        type="button"
                        onClick={() => onDelete(product)}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-500 cursor-pointer transition"
                        title="Delete Product"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                    </button>
                </div>
            </td>
        </tr>
    );
}

export default function Index({
    products,
    categories = [],
    coinSettings = {},
    retailerOptions = [],
    recentCoinTransactions = [],
    filters = {},
}) {
    const [search, setSearch] = useState(filters.search || '');
    const [categoryId, setCategoryId] = useState(filters.category_id || '');
    const [status, setStatus] = useState(filters.status || '');
    const [deleteModal, setDeleteModal] = useState({ isOpen: false, product: null, loading: false });

    const coinForm = useForm({
        coins_per_amount: coinSettings.coins_per_amount ?? 1,
        amount_step: coinSettings.amount_step ?? 100,
        cash_bonus_multiplier: coinSettings.cash_bonus_multiplier ?? 1.25,
        milestone_amount: coinSettings.milestone_amount ?? '',
        milestone_bonus_coins: coinSettings.milestone_bonus_coins ?? 0,
        coin_value_in_inr: coinSettings.coin_value_in_inr ?? 1,
        is_active: coinSettings.is_active ?? true,
    });

    const bonusForm = useForm({
        retailer_profile_id: '',
        coins: '',
        description: '',
    });

    const sampleCashReward = useMemo(() => {
        if (!coinForm.data.is_active) return { base: 0, bonus: 0, total: 0 };
        const step = Number(coinForm.data.amount_step || 100);
        const per = Number(coinForm.data.coins_per_amount || 0);
        const mult = Number(coinForm.data.cash_bonus_multiplier || 1);
        const base = step > 0 && per > 0 ? Math.floor(1000 / step) * per : 0;
        const total = mult > 1 ? Math.floor(base * mult) : base;
        return { base, bonus: Math.max(0, total - base), total };
    }, [coinForm.data]);

    const applyProductFilter = (overrides = {}) => {
        const nextSearch = overrides.search !== undefined ? overrides.search : search;
        const nextCategory = overrides.category_id !== undefined ? overrides.category_id : categoryId;
        const nextStatus = overrides.status !== undefined ? overrides.status : status;

        router.get(
            route('admin.products.index'),
            {
                search: nextSearch || undefined,
                category_id: nextCategory || undefined,
                status: nextStatus || undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const handleDeleteConfirm = () => {
        if (!deleteModal.product) return;
        setDeleteModal((prev) => ({ ...prev, loading: true }));
        router.delete(route('admin.products.destroy', deleteModal.product.id), {
            preserveScroll: true,
            onSuccess: () => setDeleteModal({ isOpen: false, product: null, loading: false }),
            onError: () => setDeleteModal((prev) => ({ ...prev, loading: false })),
        });
    };

    const handleCoinSettingsSubmit = (e) => {
        e.preventDefault();
        coinForm.post(route('admin.coin-settings.update'), { preserveScroll: true });
    };

    const handleBonusSubmit = (e) => {
        e.preventDefault();
        bonusForm.post(route('admin.coins.bonus'), {
            preserveScroll: true,
            onSuccess: () => bonusForm.reset('coins', 'description'),
        });
    };

    const productRows = products?.data || [];

    return (
        <AdminLayout
            title="Products & Coin Incentives"
            subtitle="Inline wholesale price, active toggle & global MOQ editor alongside payment-based coin rules"
            action={
                <Link
                    href={route('admin.products.create')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold transition whitespace-nowrap"
                >
                    <Plus className="w-4 h-4" />
                    <span>New Product</span>
                </Link>
            }
        >
            <Head title="Products & Coin Incentives - Admin Console" />

            <ConfirmModal
                isOpen={deleteModal.isOpen}
                onClose={() => setDeleteModal({ isOpen: false, product: null, loading: false })}
                onConfirm={handleDeleteConfirm}
                loading={deleteModal.loading}
                title="Delete Product"
                message={`Delete "${deleteModal.product?.name || ''}" from the catalog? This cannot be undone.`}
                confirmText="Delete"
                variant="danger"
            />

            <div className="space-y-6 max-w-7xl mx-auto">
                {/* 1. Inline Product Catalog Editor */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center">
                                <Package className="w-4 h-4" />
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Inline Wholesale Catalog Editor</h2>
                                <p className="text-xs text-slate-500">
                                    Edit price, global min_qty, and active visibility directly inline
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyProductFilter({ search });
                                }}
                                className="relative"
                            >
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search name or SKU..."
                                    className="min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                                />
                            </form>

                            <select
                                value={categoryId}
                                onChange={(e) => {
                                    setCategoryId(e.target.value);
                                    applyProductFilter({ category_id: e.target.value });
                                }}
                                className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:outline-none"
                            >
                                <option value="">All Categories</option>
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyProductFilter({ status: e.target.value });
                                }}
                                className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:outline-none"
                            >
                                <option value="">All Status</option>
                                <option value="active">Active Only</option>
                                <option value="inactive">Inactive Only</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="py-3 px-4">Product</th>
                                    <th className="py-3 px-4">Unit</th>
                                    <th className="py-3 px-4">Wholesale Price (₹)</th>
                                    <th className="py-3 px-4">Global min_qty</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {productRows.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-slate-400">
                                            No products found.
                                        </td>
                                    </tr>
                                ) : (
                                    productRows.map((product) => (
                                        <InlineProductRow
                                            key={`${product.id}-${product.price}-${product.default_min_qty}-${product.is_active}`}
                                            product={product}
                                            onDelete={(prod) => setDeleteModal({ isOpen: true, product: prod, loading: false })}
                                        />
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {products?.links && products.links.length > 3 && (
                        <div className="px-4 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
                            <span className="text-xs text-slate-500 tabular-nums">
                                Showing {products.from || 0}–{products.to || 0} of {products.total || 0} products
                            </span>
                            <div className="flex flex-wrap gap-1">
                                {products.links.map((link, idx) => (
                                    <Link
                                        key={idx}
                                        href={link.url || '#'}
                                        preserveScroll
                                        className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center ${
                                            link.active
                                                ? 'bg-slate-900 text-white'
                                                : link.url
                                                  ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                                  : 'bg-slate-100 text-slate-400 pointer-events-none'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* 2. Coin Incentive Rules & Manual Bonus Issuer */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Coin Rule Configurator */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-500 flex items-center justify-center">
                                    <Coins className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Coin Incentive Rules</h3>
                                    <p className="text-xs text-slate-500">
                                        Coins are awarded strictly when cash/payment is received
                                    </p>
                                </div>
                            </div>
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={Boolean(coinForm.data.is_active)}
                                    onChange={(e) => coinForm.setData('is_active', e.target.checked)}
                                    className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                                />
                                <span>Enabled</span>
                            </label>
                        </div>

                        <form onSubmit={handleCoinSettingsSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Coins Earned
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        inputMode="numeric"
                                        value={coinForm.data.coins_per_amount}
                                        onChange={(e) => coinForm.setData('coins_per_amount', e.target.value)}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    />
                                    {coinForm.errors.coins_per_amount && (
                                        <p className="text-xs text-rose-600 mt-1">{coinForm.errors.coins_per_amount}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Per Payment Step (₹)
                                    </label>
                                    <input
                                        type="number"
                                        step="1"
                                        min="1"
                                        inputMode="decimal"
                                        value={coinForm.data.amount_step}
                                        onChange={(e) => coinForm.setData('amount_step', e.target.value)}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    />
                                    {coinForm.errors.amount_step && (
                                        <p className="text-xs text-rose-600 mt-1">{coinForm.errors.amount_step}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Cash Payment Multiplier (x)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.05"
                                        min="1"
                                        max="10"
                                        inputMode="decimal"
                                        value={coinForm.data.cash_bonus_multiplier}
                                        onChange={(e) => coinForm.setData('cash_bonus_multiplier', e.target.value)}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        1 Coin Value (₹)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        inputMode="decimal"
                                        value={coinForm.data.coin_value_in_inr}
                                        onChange={(e) => coinForm.setData('coin_value_in_inr', e.target.value)}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Single Payment Milestone (₹)
                                    </label>
                                    <input
                                        type="number"
                                        step="1"
                                        min="0"
                                        inputMode="decimal"
                                        value={coinForm.data.milestone_amount}
                                        onChange={(e) => coinForm.setData('milestone_amount', e.target.value)}
                                        placeholder="e.g. 5000"
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Milestone Bonus Coins
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        inputMode="numeric"
                                        value={coinForm.data.milestone_bonus_coins}
                                        onChange={(e) => coinForm.setData('milestone_bonus_coins', e.target.value)}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs">
                                <span className="font-medium text-amber-900 flex items-center gap-1.5">
                                    <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                                    Preview for ₹1,000 Cash payment:
                                </span>
                                <span className="font-extrabold text-amber-700 tabular-nums">
                                    +{sampleCashReward.total} coins ({sampleCashReward.base} base + {sampleCashReward.bonus} cash bonus)
                                </span>
                            </div>

                            <button
                                type="submit"
                                disabled={coinForm.processing}
                                className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                            >
                                {coinForm.processing ? 'Saving Rules...' : 'Save Coin Incentive Rules'}
                            </button>
                        </form>
                    </div>

                    {/* Manual Bonus Coin Issuer + Recent Coin Log */}
                    <div className="space-y-6">
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-500 flex items-center justify-center">
                                    <Gift className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Issue Manual Bonus Coins</h3>
                                    <p className="text-xs text-slate-500">
                                        Reward a retailer directly with promotional or target bonus coins
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleBonusSubmit} className="space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Retailer</label>
                                    <select
                                        value={bonusForm.data.retailer_profile_id}
                                        onChange={(e) => bonusForm.setData('retailer_profile_id', e.target.value)}
                                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                                        required
                                    >
                                        <option value="">Select retailer...</option>
                                        {retailerOptions.map((r) => (
                                            <option key={r.id} value={r.id}>
                                                {r.shop_name} ({r.coin_balance} coins)
                                            </option>
                                        ))}
                                    </select>
                                    {bonusForm.errors.retailer_profile_id && (
                                        <p className="text-xs text-rose-600 mt-1">{bonusForm.errors.retailer_profile_id}</p>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                                            Bonus Coins
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            inputMode="numeric"
                                            value={bonusForm.data.coins}
                                            onChange={(e) => bonusForm.setData('coins', e.target.value)}
                                            placeholder="e.g. 50"
                                            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-bold tabular-nums focus:border-slate-900 focus:outline-none"
                                            required
                                        />
                                        {bonusForm.errors.coins && (
                                            <p className="text-xs text-rose-600 mt-1">{bonusForm.errors.coins}</p>
                                        )}
                                    </div>
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                                            Reason / Note
                                        </label>
                                        <input
                                            type="text"
                                            value={bonusForm.data.description}
                                            onChange={(e) => bonusForm.setData('description', e.target.value)}
                                            placeholder="e.g. Monthly volume achievement"
                                            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm focus:border-slate-900 focus:outline-none"
                                            required
                                        />
                                        {bonusForm.errors.description && (
                                            <p className="text-xs text-rose-600 mt-1">{bonusForm.errors.description}</p>
                                        )}
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={bonusForm.processing}
                                    className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                                >
                                    {bonusForm.processing ? 'Issuing...' : 'Issue Bonus Coins'}
                                </button>
                            </form>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                            <div className="px-5 py-3.5 border-b border-slate-200">
                                <h3 className="text-sm font-bold text-slate-900">Recent Coin Movements</h3>
                            </div>
                            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                                {recentCoinTransactions.length === 0 ? (
                                    <p className="py-8 text-center text-xs text-slate-400">No coin movements yet.</p>
                                ) : (
                                    recentCoinTransactions.map((tx) => (
                                        <div key={tx.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-xs font-bold text-slate-900 truncate">
                                                        {tx.shop_name}
                                                    </span>
                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                                        {tx.type}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-500 truncate">{tx.description}</p>
                                            </div>
                                            <span
                                                className={`text-xs font-extrabold tabular-nums shrink-0 ${
                                                    tx.coins >= 0 ? 'text-amber-600' : 'text-rose-600'
                                                }`}
                                            >
                                                {tx.coins >= 0 ? `+${tx.coins}` : tx.coins}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
