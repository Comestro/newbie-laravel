import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { Building2, Coins, Save, ShieldCheck, Truck } from 'lucide-react';

export default function Index({ settings, business = {}, delivery = {} }) {
    const [activeTab, setActiveTab] = useState(() => {
        if (typeof window === 'undefined') return 'business';
        const t = new URLSearchParams(window.location.search).get('tab');
        return ['loyalty', 'delivery'].includes(t) ? t : 'business';
    });

    const switchTab = (tab) => {
        setActiveTab(tab);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set('tab', tab);
            window.history.replaceState({}, '', url);
        }
    };
    const businessForm = useForm({
        store_name: business.store_name || 'Newbie Services',
        store_proprietor: business.store_proprietor || 'Waseem Reza',
        store_email: business.store_email || 'waseem.purnea@gmail.com',
        store_phone: business.store_phone || '+91 9973386688',
        store_gstin: business.store_gstin ?? '',
        store_pan: business.store_pan ?? '',
        store_address: business.store_address || 'Sipahi Tola, Madhubani Road, Purnea',
    });

    const handleBusinessSubmit = (e) => {
        e.preventDefault();
        businessForm.post('/admin/settings/business', { preserveScroll: true });
    };

    const deliveryForm = useForm({
        delivery_charge_enabled: Boolean(delivery.delivery_charge_enabled ?? true),
        delivery_charge_amount: delivery.delivery_charge_amount ?? 40,
        free_delivery_min_order: delivery.free_delivery_min_order ?? 499,
    });

    const handleDeliverySubmit = (e) => {
        e.preventDefault();
        deliveryForm.post('/admin/settings/delivery', { preserveScroll: true });
    };

    const initialFee = Number(settings.membership_fee ?? 49);
    const initialRate = Math.max(1, Number(settings.points_per_rupee ?? 100));
    const initialTotalBonus = Number(settings.membership_bonus_points ?? 5000);
    const [extraJoinPoints, setExtraJoinPoints] = useState(
        Math.max(0, initialTotalBonus - Math.round(initialFee * initialRate))
    );

    const { data, setData, post, processing, errors } = useForm({
        membership_fee: settings.membership_fee ?? 49,
        membership_bonus_points: settings.membership_bonus_points ?? 5000,
        points_per_rupee: settings.points_per_rupee ?? 100,
        require_membership_for_order: Boolean(settings.require_membership_for_order),
        membership_required_for: settings.membership_required_for ?? 'both',
        earn_points_on_order: Boolean(settings.earn_points_on_order ?? true),
        points_per_100_rupees: settings.points_per_100_rupees ?? 1,
        shopping_levels_enabled: Boolean(settings.shopping_levels_enabled ?? true),
        level_up_rewards_enabled: Boolean(settings.level_up_rewards_enabled ?? true),
        milestone_rewards_enabled: Boolean(settings.milestone_rewards_enabled ?? true),
    });

    const syncBonusTotal = (nextFee, nextRate, nextExtra) => {
        const feeVal = Math.max(0, Number(nextFee) || 0);
        const rateVal = Math.max(1, Number(nextRate) || 100);
        const extraVal = Math.max(0, Number(nextExtra) || 0);
        return Math.round(feeVal * rateVal) + extraVal;
    };

    const handleFeeChange = (val) => {
        setData((prev) => ({
            ...prev,
            membership_fee: val,
            membership_bonus_points: syncBonusTotal(val, prev.points_per_rupee, extraJoinPoints),
        }));
    };

    const handleExtraPointsChange = (val) => {
        const cleaned = val === '' ? '' : Math.max(0, parseInt(val, 10) || 0);
        setExtraJoinPoints(cleaned);
        setData('membership_bonus_points', syncBonusTotal(data.membership_fee, data.points_per_rupee, cleaned));
    };

    const handleRateChange = (val) => {
        setData((prev) => ({
            ...prev,
            points_per_rupee: val,
            membership_bonus_points: syncBonusTotal(prev.membership_fee, val, extraJoinPoints),
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        post('/admin/settings', { preserveScroll: true });
    };

    const pointsPerRupee = Math.max(1, Number(data.points_per_rupee) || 100);
    const bonusWorth = (Number(data.membership_bonus_points || 0) / pointsPerRupee).toFixed(2);

    return (
        <AdminLayout
            title="Store & Admin Settings"
            subtitle="Manage business details, tax info, membership pricing, and loyalty point rules"
        >
            <Head title="Store & Admin Settings - Admin Console" />

            <div className="max-w-2xl space-y-6">
                {/* Settings Tabs */}
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                    <button
                        type="button"
                        onClick={() => switchTab('business')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                            activeTab === 'business'
                                ? 'bg-white text-purple-700 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Business Details</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => switchTab('loyalty')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                            activeTab === 'loyalty'
                                ? 'bg-white text-purple-700 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Loyalty Points</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => switchTab('delivery')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                            activeTab === 'delivery'
                                ? 'bg-white text-purple-700 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Truck className="w-3.5 h-3.5" />
                        <span>Delivery Charges</span>
                    </button>
                </div>

                {/* Business & Tax Details */}
                {activeTab === 'business' && (
                <form onSubmit={handleBusinessSubmit} className="space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-xs space-y-5">
                        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                <Building2 className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Business &amp; Tax Details</h2>
                                <p className="text-[11px] text-slate-400">Update your official store name, email, phone, GSTIN, PAN, and address</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Business / Store Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={businessForm.data.store_name}
                                    onChange={(e) => businessForm.setData('store_name', e.target.value)}
                                    placeholder="Newbie Services"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                                {businessForm.errors.store_name && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_name}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Proprietor Name
                                </label>
                                <input
                                    type="text"
                                    value={businessForm.data.store_proprietor}
                                    onChange={(e) => businessForm.setData('store_proprietor', e.target.value)}
                                    placeholder="Waseem Reza"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                                {businessForm.errors.store_proprietor && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_proprietor}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Official Email <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="email"
                                    value={businessForm.data.store_email}
                                    onChange={(e) => businessForm.setData('store_email', e.target.value)}
                                    placeholder="support@newbieservice.com"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                                {businessForm.errors.store_email && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_email}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Contact Phone
                                </label>
                                <input
                                    type="text"
                                    value={businessForm.data.store_phone}
                                    onChange={(e) => businessForm.setData('store_phone', e.target.value)}
                                    placeholder="+91 98765 43210"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                                {businessForm.errors.store_phone && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_phone}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    GST Number (GSTIN)
                                </label>
                                <input
                                    type="text"
                                    value={businessForm.data.store_gstin}
                                    onChange={(e) => businessForm.setData('store_gstin', e.target.value.toUpperCase())}
                                    placeholder="27ABCDE1234F1Z5"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 uppercase focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                                {businessForm.errors.store_gstin && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_gstin}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    PAN Number
                                </label>
                                <input
                                    type="text"
                                    value={businessForm.data.store_pan}
                                    onChange={(e) => businessForm.setData('store_pan', e.target.value.toUpperCase())}
                                    placeholder="ABCDE1234F"
                                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 uppercase focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                />
                                {businessForm.errors.store_pan && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_pan}</p>}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Registered Business Address
                            </label>
                            <textarea
                                rows={2}
                                value={businessForm.data.store_address}
                                onChange={(e) => businessForm.setData('store_address', e.target.value)}
                                placeholder="Shop / Warehouse address, City, State - Pincode"
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            />
                            {businessForm.errors.store_address && <p className="text-xs text-rose-500 mt-1">{businessForm.errors.store_address}</p>}
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={businessForm.processing}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                        >
                            <Save className="w-4 h-4" />
                            <span>{businessForm.processing ? 'Saving...' : 'Save Business Details'}</span>
                        </button>
                    </div>
                </form>
                )}

                {activeTab === 'loyalty' && (
                <form onSubmit={handleSubmit} className="space-y-6">
                {/* Membership Plan Configuration */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-xs space-y-5">
                    <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">Membership Plan & Order Access</h2>
                            <p className="text-[11px] text-slate-400">Control membership pricing and whether non-members can place orders</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Monthly Membership Fee (₹ / month)
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={data.membership_fee}
                                onChange={(e) => handleFeeChange(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            />
                            {errors.membership_fee && <p className="text-xs text-rose-500 mt-1">{errors.membership_fee}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Extra Bonus Points on Join
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={extraJoinPoints}
                                onChange={(e) => handleExtraPointsChange(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            />
                            {(() => {
                                const feeNum = Math.max(0, Number(data.membership_fee) || 0);
                                const basePts = Math.round(feeNum * pointsPerRupee);
                                const extraPts = Math.max(0, Number(extraJoinPoints) || 0);
                                const totalPts = basePts + extraPts;
                                return (
                                    <p className="text-[11px] font-semibold text-purple-700 mt-1.5">
                                        Base: {basePts.toLocaleString()} pts (₹{feeNum}) + Extra: {extraPts.toLocaleString()} pts = {totalPts.toLocaleString()} total pts
                                    </p>
                                );
                            })()}
                            {errors.membership_bonus_points && <p className="text-xs text-rose-500 mt-1">{errors.membership_bonus_points}</p>}
                        </div>
                    </div>

                    <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={data.require_membership_for_order}
                            onChange={(e) => setData('require_membership_for_order', e.target.checked)}
                            className="mt-0.5 rounded accent-purple-600"
                        />
                        <div>
                            <span className="text-xs font-bold text-slate-900 block">
                                Require Membership Plan to Place Orders
                            </span>
                            <span className="text-[11px] text-slate-500">
                                When enabled, selected account types must purchase the membership plan before placing an order. Disable to allow orders without membership.
                            </span>
                        </div>
                    </label>

                    {data.require_membership_for_order && (
                        <div className="p-4 rounded-xl bg-purple-50/40 border border-purple-100 space-y-2.5">
                            <span className="block text-xs font-bold text-slate-900">
                                Who requires membership to place orders?
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <label
                                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                                        data.membership_required_for === 'retailer'
                                            ? 'bg-white border-purple-400 shadow-xs'
                                            : 'bg-white/60 border-slate-200/80 hover:border-slate-300'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="membership_required_for"
                                        value="retailer"
                                        checked={data.membership_required_for === 'retailer'}
                                        onChange={() => setData('membership_required_for', 'retailer')}
                                        className="mt-0.5 accent-purple-600"
                                    />
                                    <div>
                                        <span className="text-xs font-bold text-slate-900 block">Retailers Only</span>
                                        <span className="text-[11px] text-slate-500">
                                            Only retailers need membership; regular customers can order without it.
                                        </span>
                                    </div>
                                </label>

                                <label
                                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                                        data.membership_required_for === 'both'
                                            ? 'bg-white border-purple-400 shadow-xs'
                                            : 'bg-white/60 border-slate-200/80 hover:border-slate-300'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="membership_required_for"
                                        value="both"
                                        checked={data.membership_required_for === 'both'}
                                        onChange={() => setData('membership_required_for', 'both')}
                                        className="mt-0.5 accent-purple-600"
                                    />
                                    <div>
                                        <span className="text-xs font-bold text-slate-900 block">Customers &amp; Retailers</span>
                                        <span className="text-[11px] text-slate-500">
                                            Both customers and retailers must have an active membership to order.
                                        </span>
                                    </div>
                                </label>
                            </div>
                            {errors.membership_required_for && (
                                <p className="text-xs text-rose-500 mt-1">{errors.membership_required_for}</p>
                            )}
                        </div>
                    )}
                </div>

                {/* Loyalty Point Value Configuration */}
                <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-xs space-y-5">
                    <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Coins className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">Loyalty Points Conversion Rate</h2>
                            <p className="text-[11px] text-slate-400">Set how many loyalty points equal ₹1 during checkout &amp; top-ups</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Points Required per ₹1 (Redeem / Top-up)
                            </label>
                            <input
                                type="number"
                                min="1"
                                step="1"
                                value={data.points_per_rupee}
                                onChange={(e) => handleRateChange(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            />
                            {errors.points_per_rupee && <p className="text-xs text-rose-500 mt-1">{errors.points_per_rupee}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Points Earned per ₹100 Spent
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="1"
                                disabled={!data.earn_points_on_order}
                                value={data.points_per_100_rupees}
                                onChange={(e) => setData('points_per_100_rupees', e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 disabled:bg-slate-100 disabled:text-slate-400"
                            />
                            {errors.points_per_100_rupees && <p className="text-xs text-rose-500 mt-1">{errors.points_per_100_rupees}</p>}
                        </div>
                    </div>

                    <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={data.earn_points_on_order}
                            onChange={(e) => setData('earn_points_on_order', e.target.checked)}
                            className="mt-0.5 rounded accent-purple-600"
                        />
                        <div>
                            <span className="text-xs font-bold text-slate-900 block">
                                Award Loyalty Points on Order Placement
                            </span>
                            <span className="text-[11px] text-slate-500">
                                When enabled, customers earn {Number(data.points_per_100_rupees || 0)} point(s) for every ₹100 spent on an order.
                            </span>
                        </div>
                    </label>

                    <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={data.level_up_rewards_enabled}
                            onChange={(e) => setData('level_up_rewards_enabled', e.target.checked)}
                            className="mt-0.5 rounded accent-purple-600"
                        />
                        <div>
                            <span className="text-xs font-bold text-slate-900 block">
                                Award Loyalty Points on Shopping Level-Up
                            </span>
                            <span className="text-[11px] text-slate-500">
                                When enabled, customers earn the configured bonus points when reaching a new shopping level (Bronze, Silver, Gold, etc.).
                            </span>
                        </div>
                    </label>

                    <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-100 text-xs text-purple-900 space-y-1">
                        <p className="font-bold">Live Preview:</p>
                        <p>&bull; Conversion rate: <span className="font-bold">{pointsPerRupee} Points = ₹1.00</span></p>
                        <p>&bull; Member pays <span className="font-bold">₹{data.membership_fee || 0}/month</span> and receives <span className="font-bold">{Number(data.membership_bonus_points || 0).toLocaleString()} Points</span> (worth <span className="font-bold">₹{bonusWorth}</span>)</p>
                        <p>&bull; Direct top-up of ₹100 gives <span className="font-bold">{(100 * pointsPerRupee).toLocaleString()} Points</span></p>
                        <p>
                            &bull; Order reward:{' '}
                            {data.earn_points_on_order ? (
                                <span className="font-bold">
                                    Earn {Number(data.points_per_100_rupees || 0)} point(s) per ₹100 spent (₹500 order = {5 * Number(data.points_per_100_rupees || 0)} points)
                                </span>
                            ) : (
                                <span className="font-bold text-slate-600">Disabled (0 points earned on orders)</span>
                            )}
                        </p>
                    </div>
                </div>

                <div className="flex justify-end">
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                    >
                        <Save className="w-4 h-4" />
                        <span>{processing ? 'Saving...' : 'Save Settings'}</span>
                    </button>
                </div>
                </form>
                )}

                {activeTab === 'delivery' && (
                    <form onSubmit={handleDeliverySubmit} className="space-y-6">
                        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-xs space-y-5">
                            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
                                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <Truck className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">Delivery Charge Rules</h2>
                                    <p className="text-[11px] text-slate-400">
                                        Configure whether delivery fees apply and the minimum order for free delivery
                                    </p>
                                </div>
                            </div>

                            <label className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/70 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={deliveryForm.data.delivery_charge_enabled}
                                    onChange={(e) =>
                                        deliveryForm.setData('delivery_charge_enabled', e.target.checked)
                                    }
                                    className="mt-0.5 rounded accent-purple-600"
                                />
                                <div>
                                    <span className="text-xs font-bold text-slate-900 block">
                                        Charge Delivery Fee on Orders
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                        Disable this option to offer free delivery on every order regardless of order value.
                                    </span>
                                </div>
                            </label>

                            {deliveryForm.data.delivery_charge_enabled && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                            Delivery Charge (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={deliveryForm.data.delivery_charge_amount}
                                            onChange={(e) =>
                                                deliveryForm.setData('delivery_charge_amount', e.target.value)
                                            }
                                            className="w-full rounded-xl border border-slate-200 text-xs py-2.5 px-3 font-mono"
                                        />
                                        {deliveryForm.errors.delivery_charge_amount && (
                                            <p className="text-xs text-rose-500 mt-1">
                                                {deliveryForm.errors.delivery_charge_amount}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                                            Free Delivery Min. Order (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={deliveryForm.data.free_delivery_min_order}
                                            onChange={(e) =>
                                                deliveryForm.setData('free_delivery_min_order', e.target.value)
                                            }
                                            className="w-full rounded-xl border border-slate-200 text-xs py-2.5 px-3 font-mono"
                                        />
                                        <p className="text-[10px] text-slate-400 mt-1">
                                            Set 0 to charge delivery fee on all orders.
                                        </p>
                                        {deliveryForm.errors.free_delivery_min_order && (
                                            <p className="text-xs text-rose-500 mt-1">
                                                {deliveryForm.errors.free_delivery_min_order}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs text-emerald-900">
                                {!deliveryForm.data.delivery_charge_enabled ? (
                                    <span className="font-semibold">
                                        Delivery is FREE on all orders.
                                    </span>
                                ) : Number(deliveryForm.data.free_delivery_min_order || 0) > 0 ? (
                                    <span>
                                        Orders below{' '}
                                        <strong>₹{Number(deliveryForm.data.free_delivery_min_order || 0)}</strong>{' '}
                                        pay{' '}
                                        <strong>₹{Number(deliveryForm.data.delivery_charge_amount || 0)}</strong>{' '}
                                        delivery fee; orders{' '}
                                        <strong>₹{Number(deliveryForm.data.free_delivery_min_order || 0)}+</strong>{' '}
                                        get <strong>FREE delivery</strong>.
                                    </span>
                                ) : (
                                    <span>
                                        Flat <strong>₹{Number(deliveryForm.data.delivery_charge_amount || 0)}</strong>{' '}
                                        delivery fee applies on all orders.
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={deliveryForm.processing}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                            >
                                <Save className="w-4 h-4" />
                                <span>{deliveryForm.processing ? 'Saving...' : 'Save Delivery Settings'}</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </AdminLayout>
    );
}

