import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import RetailerLayout from '../../Layouts/RetailerLayout';
import PosProductPicker from '../../Components/Orders/PosProductPicker';
import { openRazorpayCheckout, startMembershipCheckout } from '../../utils/razorpay';
import { formatInr } from '../../utils/currency';
import { clearDraft, loadDraft, saveDraft } from '../../utils/draftStorage';
import {
    Banknote,
    Coins,
    CreditCard,
    Crown,
    MapPin,
    Minus,
    Plus,
    Receipt,
    ShieldAlert,
    ShoppingBag,
    Sparkles,
    Tag,
    Trash2,
    Wallet,
    X,
    Zap,
} from 'lucide-react';

export default function QuickOrder({
    products = [],
    addresses = [],
    cartItems = [],
    shopProfile = {},
    deliveryConfig = {},
    canPlaceOrder = false,
    needsMembership = false,
    payLaterSummary = null,
}) {
    const DRAFT_KEY = 'newbie_retailer_quick_order_draft';
    const { auth, loyaltyConfig = {} } = usePage().props;
    const defaultAddr = addresses.find((a) => a.is_default) || addresses[0] || null;
    const [couponInput, setCouponInput] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [applyingCoupon, setApplyingCoupon] = useState(false);
    const [appliedOffer, setAppliedOffer] = useState(null);
    const [usePoints, setUsePoints] = useState(false);
    const [pointsToUse, setPointsToUse] = useState(0);
    const [payingOnline, setPayingOnline] = useState(false);
    const [activatingMembership, setActivatingMembership] = useState(false);

    const handleActivateMembership = () => {
        startMembershipCheckout({
            user: auth?.user,
            setLoading: setActivatingMembership,
        });
    };

    const { data, setData, post, transform, processing, errors } = useForm(() => {
        const draft = loadDraft(DRAFT_KEY, {
            address_id: defaultAddr ? defaultAddr.id : '',
            items: [],
            payment_method: 'COD',
            coupon_code: '',
            notes: '',
        });
        return {
            ...draft,
            items: cartItems.length > 0 ? cartItems : draft.items,
        };
    });

    const isFirstSync = useRef(cartItems.length > 0);

    useEffect(() => {
        saveDraft(DRAFT_KEY, data);
    }, [data]);

    useEffect(() => {
        if (isFirstSync.current) {
            isFirstSync.current = false;
            return;
        }
        const timer = setTimeout(() => {
            axios.post('/retailer/quick-order/cart', {
                items: data.items.map((item) => ({
                    variant_id: item.variant_id,
                    quantity: item.quantity,
                })),
            }).catch(() => {});
        }, 300);

        return () => clearTimeout(timer);
    }, [data.items]);

    const addItemToBill = (product, variant, qty) => {
        const unitPrice = Number(variant.bulk_price ?? variant.retail_price ?? 0);
        setData((prev) => {
            const existingIndex = prev.items.findIndex(
                (item) => Number(item.variant_id) === Number(variant.id)
            );
            if (existingIndex !== -1) {
                const updated = [...prev.items];
                const nextQty = updated[existingIndex].quantity + qty;
                updated[existingIndex] = { ...updated[existingIndex], quantity: nextQty };
                return { ...prev, items: updated };
            }

            return {
                ...prev,
                items: [
                    ...prev.items,
                    {
                        product_id: product.id,
                        variant_id: variant.id,
                        product_name: product.name,
                        unit_size: variant.unit_size || variant.variant_name,
                        price: unitPrice,
                        stock: Number(variant.stock),
                        quantity: qty,
                    },
                ],
            };
        });
    };

    const updateQty = (variantId, nextQty) => {
        setData((prev) => ({
            ...prev,
            items: prev.items.map((item) => {
                if (Number(item.variant_id) !== Number(variantId)) return item;
                const clamped = Math.max(1, Number(nextQty) || 1);
                return { ...item, quantity: clamped };
            }),
        }));
    };

    const removeItem = (variantId) => {
        setData((prev) => ({
            ...prev,
            items: prev.items.filter((item) => Number(item.variant_id) !== Number(variantId)),
        }));
    };

    const totalUnits = useMemo(
        () => data.items.reduce((sum, item) => sum + item.quantity, 0),
        [data.items]
    );
    const subtotal = useMemo(
        () => data.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
        [data.items]
    );
    const deliveryFee = useMemo(() => {
        if (subtotal <= 0 || !deliveryConfig?.delivery_charge_enabled) return 0;
        const minFree = Number(deliveryConfig?.free_delivery_min_order ?? 499);
        if (minFree > 0 && subtotal >= minFree) return 0;
        return Number(deliveryConfig?.delivery_charge_amount ?? 40);
    }, [subtotal, deliveryConfig]);
    const offerDiscount = appliedOffer ? Number(appliedOffer.discount || 0) : 0;
    const couponDiscount = appliedCoupon ? Number(appliedCoupon.discount || 0) : 0;
    const afterDiscountsTotal = Math.max(0, subtotal + deliveryFee - offerDiscount - couponDiscount);

    const userPoints = Number(auth?.user?.loyalty_points || 0);
    const pointsPerRupee = Math.max(1, Number(loyaltyConfig?.points_per_rupee || 100));
    const maxUsablePoints = Math.min(userPoints, Math.floor(afterDiscountsTotal * pointsPerRupee));
    const activePointsUsed = usePoints
        ? Math.max(0, Math.min(Number(pointsToUse) || 0, maxUsablePoints))
        : 0;
    const pointsDiscount = Number((activePointsUsed / pointsPerRupee).toFixed(2));
    const grandTotal = Math.max(0, Number((afterDiscountsTotal - pointsDiscount).toFixed(2)));

    useEffect(() => {
        if (data.items.length === 0) {
            setAppliedOffer(null);
            return;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
            try {
                const res = await axios.post('/retailer/quick-order/preview-offer', {
                    items: data.items.map((i) => ({
                        variant_id: i.variant_id,
                        quantity: i.quantity,
                    })),
                });
                if (!cancelled) {
                    setAppliedOffer(res.data?.offer || null);
                }
            } catch {
                if (!cancelled) {
                    setAppliedOffer(null);
                }
            }
        }, 180);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [data.items]);

    const handleApplyCoupon = async () => {
        const code = couponInput.trim();
        if (!code || subtotal <= 0) return;
        setApplyingCoupon(true);
        try {
            const res = await axios.post('/retailer/quick-order/apply-coupon', {
                code,
                subtotal,
            });
            setAppliedCoupon(res.data);
            setData('coupon_code', res.data.code);
            toast.success(res.data.message || 'Coupon applied!');
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Unable to apply coupon.');
        } finally {
            setApplyingCoupon(false);
        }
    };

    const removeCoupon = () => {
        setAppliedCoupon(null);
        setCouponInput('');
        setData('coupon_code', '');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (data.items.length === 0 || !canPlaceOrder) return;

        if (data.payment_method === 'ONLINE' && grandTotal > 0) {
            setPayingOnline(true);
            try {
                const res = await axios.post('/retailer/quick-order/razorpay', {
                    items: data.items.map((i) => ({
                        variant_id: i.variant_id,
                        quantity: i.quantity,
                    })),
                    coupon_code: appliedCoupon?.code || '',
                    points_to_use: activePointsUsed,
                });

                if (res.data?.free) {
                    transform((current) => ({
                        ...current,
                        coupon_code: appliedCoupon?.code || '',
                        points_to_use: activePointsUsed,
                    }));
                    post('/retailer/quick-order', {
                        onSuccess: () => clearDraft(DRAFT_KEY),
                        onFinish: () => setPayingOnline(false),
                    });
                    return;
                }

                await openRazorpayCheckout({
                    orderData: res.data,
                    description: 'Retailer Wholesale Quick Order',
                    prefill: {
                        name: auth?.user?.name || '',
                        email: auth?.user?.email || '',
                        contact: auth?.user?.phone || '',
                    },
                    onFailure: (msg) => {
                        toast.error(msg);
                        setPayingOnline(false);
                    },
                    onSuccess: (paymentResponse) => {
                        router.post('/retailer/quick-order', {
                            ...data,
                            coupon_code: appliedCoupon?.code || '',
                            points_to_use: activePointsUsed,
                            razorpay_order_id: paymentResponse.razorpay_order_id,
                            razorpay_payment_id: paymentResponse.razorpay_payment_id,
                            razorpay_signature: paymentResponse.razorpay_signature,
                        }, {
                            onSuccess: () => clearDraft(DRAFT_KEY),
                            onFinish: () => setPayingOnline(false),
                        });
                    },
                    onDismiss: () => setPayingOnline(false),
                });
            } catch (err) {
                toast.error(err?.response?.data?.message || 'Unable to start online payment.');
                setPayingOnline(false);
            }
            return;
        }

        transform((current) => ({
            ...current,
            coupon_code: appliedCoupon?.code || '',
            points_to_use: activePointsUsed,
        }));
        post('/retailer/quick-order', {
            onSuccess: () => clearDraft(DRAFT_KEY),
        });
    };

    return (
        <RetailerLayout
            title="Quick Order"
            subtitle="Fast bulk ordering with wholesale retailer pricing"
        >
            <Head title="Quick Order - Retailer Console" />

            {!canPlaceOrder && (
                <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-amber-900 font-medium">
                        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                            {needsMembership
                                ? 'Active membership is required before placing orders.'
                                : `KYC verification (${shopProfile.status || 'PENDING'}) is required before placing orders.`}
                        </span>
                    </div>
                    {needsMembership ? (
                        <button
                            type="button"
                            onClick={handleActivateMembership}
                            disabled={activatingMembership}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
                        >
                            {activatingMembership
                                ? 'Opening Payment...'
                                : `Activate Membership (Pay ₹${loyaltyConfig.membership_fee ?? 49})`}
                        </button>
                    ) : (
                        <Link
                            href="/retailer/kyc"
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition"
                        >
                            View KYC
                        </Link>
                    )}
                </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[calc(100vh-152px)]">
                {/* LEFT: Shared POS Product Picker (no stock, emerald theme) */}
                <div className="lg:col-span-7 lg:h-full min-h-0">
                    <PosProductPicker
                        products={products}
                        items={data.items}
                        onAddItem={addItemToBill}
                        showStock={false}
                        accent="emerald"
                    />
                </div>

                {/* RIGHT: Retailer Quick Order Cart */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-emerald-200/70 shadow-sm overflow-hidden flex flex-col lg:h-full min-h-0">
                    <div className="shrink-0 p-3.5 bg-gradient-to-r from-emerald-700 to-teal-700 text-white space-y-2.5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Receipt className="w-4 h-4 text-emerald-200" />
                                <span className="text-xs font-bold uppercase tracking-wider">
                                    Wholesale Order Cart
                                </span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-white">
                                {data.items.length} items • {totalUnits} units
                            </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-emerald-50">
                            <MapPin className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                            {addresses.length > 0 ? (
                                <select
                                    value={data.address_id}
                                    onChange={(e) => setData('address_id', e.target.value)}
                                    className="w-full text-xs rounded-lg border border-white/20 bg-white/10 text-white py-1.5 px-2.5 focus:border-white focus:ring-0"
                                >
                                    {addresses.map((addr) => (
                                        <option key={addr.id} value={addr.id} className="text-slate-900">
                                            [{addr.label || 'Address'}] {addr.line1}, {addr.city}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <span className="truncate">
                                    {shopProfile.shop_address || 'Default shop address'}
                                </span>
                            )}
                        </div>
                    </div>

                    {errors.items && (
                        <div className="px-3.5 py-2 bg-rose-50 border-b border-rose-100 text-xs text-rose-700 font-medium">
                            {errors.items}
                        </div>
                    )}

                    {/* Scrollable Cart Items + Options + Summary */}
                    <div className="flex-1 min-h-0 overflow-y-auto">
                        <div className="px-4 py-2.5 divide-y divide-slate-100">
                        {data.items.length === 0 ? (
                            <div className="py-10 text-center text-slate-400">
                                <ShoppingBag className="w-7 h-7 mx-auto mb-1.5 opacity-40" />
                                <p className="text-xs">Select a product on the left to add to order</p>
                            </div>
                        ) : (
                            data.items.map((item) => (
                                <div
                                    key={item.variant_id}
                                    className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold text-slate-900 truncate">
                                            {item.product_name}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {item.unit_size} • ₹{item.price.toFixed(2)}
                                        </p>
                                    </div>

                                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                item.quantity <= 1
                                                    ? removeItem(item.variant_id)
                                                    : updateQty(item.variant_id, item.quantity - 1)
                                            }
                                            className="px-2 py-1 text-slate-600 hover:text-purple-700"
                                        >
                                            <Minus className="w-3 h-3" />
                                        </button>
                                        <input
                                            type="number"
                                            min="1"
                                            value={item.quantity}
                                            onChange={(e) => updateQty(item.variant_id, e.target.value)}
                                            className="w-10 text-center text-xs font-bold bg-transparent border-0 py-0.5 px-0 focus:ring-0 tabular-nums"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => updateQty(item.variant_id, item.quantity + 1)}
                                            className="px-2 py-1 text-slate-600 hover:text-purple-700"
                                        >
                                            <Plus className="w-3 h-3" />
                                        </button>
                                    </div>

                                    <div className="text-right shrink-0 min-w-[72px]">
                                        <p className="text-xs font-bold text-slate-900 tabular-nums">
                                            ₹{(item.price * item.quantity).toFixed(2)}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => removeItem(item.variant_id)}
                                        className="p-1 text-slate-400 hover:text-rose-600 shrink-0 transition"
                                        title="Remove"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Options & Summary */}
                    <div className="p-3.5 bg-slate-50/90 border-t border-slate-200/80 space-y-2.5">
                        {/* Payment Method */}
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                Payment Method
                            </label>
                            <div className={`grid ${payLaterSummary?.pay_later_enabled ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}>
                                <button
                                    type="button"
                                    onClick={() => setData('payment_method', 'COD')}
                                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition ${
                                        data.payment_method === 'COD'
                                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-xs'
                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                    }`}
                                >
                                    <Banknote className="w-3.5 h-3.5" />
                                    <span>Cash on Delivery</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setData('payment_method', 'ONLINE')}
                                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition ${
                                        data.payment_method === 'ONLINE'
                                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-xs'
                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                    }`}
                                >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>Pay Online</span>
                                </button>
                                {payLaterSummary?.pay_later_enabled && (() => {
                                    const availCredit = Number(payLaterSummary.available_credit || 0);
                                    const hasDue = Number(payLaterSummary.outstanding_due || 0) > 0;
                                    const insufficient = grandTotal > availCredit;
                                    const hoverMsg = insufficient
                                        ? hasDue
                                            ? `Order total (${formatInr(grandTotal)}) exceeds your available Pay Later credit (${formatInr(availCredit)}). Clear dues or choose another payment method.`
                                            : `Order total (${formatInr(grandTotal)}) exceeds your Pay Later limit (${formatInr(availCredit)}).`
                                        : '';
                                    return (
                                        <div className="relative group">
                                            <button
                                                type="button"
                                                disabled={insufficient}
                                                onClick={() => setData('payment_method', 'PAY_LATER')}
                                                className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-semibold transition ${
                                                    insufficient
                                                        ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                                                        : data.payment_method === 'PAY_LATER'
                                                        ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-xs'
                                                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                                }`}
                                            >
                                                <Wallet className="w-3.5 h-3.5" />
                                                <span>Pay Later</span>
                                            </button>
                                            {insufficient && (
                                                <div className="pointer-events-none hidden group-hover:block absolute bottom-full right-0 mb-2 w-60 rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-medium text-white shadow-lg z-30">
                                                    {hoverMsg}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>

                        {/* Coupon Code */}
                        <div>
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                Coupon Code
                            </label>
                            {appliedCoupon ? (
                                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                                    <div className="flex items-center gap-1.5 text-emerald-800 font-semibold">
                                        <Tag className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>{appliedCoupon.code}</span>
                                        <span className="text-emerald-600">
                                            (-₹{Number(appliedCoupon.discount).toFixed(2)})
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={removeCoupon}
                                        className="text-emerald-700 hover:text-rose-600"
                                        title="Remove coupon"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            ) : (
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={couponInput}
                                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                        placeholder="Enter coupon code..."
                                        className="flex-1 text-xs rounded-xl border border-slate-200 bg-white py-1.5 px-3 uppercase"
                                    />
                                    <button
                                        type="button"
                                        disabled={applyingCoupon || !couponInput.trim() || subtotal <= 0}
                                        onClick={handleApplyCoupon}
                                        className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition"
                                    >
                                        {applyingCoupon ? '...' : 'Apply'}
                                    </button>
                                </div>
                            )}
                        </div>

                        {userPoints > 0 && (
                            <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                                <label className="flex items-center justify-between text-xs font-semibold text-amber-900 cursor-pointer">
                                    <span className="flex items-center gap-1.5">
                                        <Coins className="w-3.5 h-3.5 text-amber-600" />
                                        Use Loyalty Points ({userPoints.toLocaleString()} pts)
                                    </span>
                                    <input
                                        type="checkbox"
                                        checked={usePoints}
                                        disabled={maxUsablePoints <= 0}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setUsePoints(checked);
                                            if (checked) {
                                                setPointsToUse(maxUsablePoints);
                                            }
                                        }}
                                        className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                                    />
                                </label>
                                {usePoints && maxUsablePoints > 0 && (
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min="0"
                                            max={maxUsablePoints}
                                            value={pointsToUse}
                                            onChange={(e) => setPointsToUse(e.target.value)}
                                            className="w-24 text-xs rounded-lg border border-amber-200 bg-white px-2 py-1 text-slate-900"
                                        />
                                        <span className="text-[11px] text-amber-700">
                                            Max {maxUsablePoints.toLocaleString()} pts (Saves ₹{pointsDiscount.toFixed(2)})
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {appliedOffer && offerDiscount > 0 && (
                            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-purple-50 border border-purple-200 text-xs">
                                <div className="flex items-center gap-1.5 text-purple-800 font-semibold">
                                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                                    <span>{appliedOffer.title}</span>
                                </div>
                                <span className="font-bold text-purple-700">-₹{offerDiscount.toFixed(2)}</span>
                            </div>
                        )}

                        <input
                            type="text"
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                            placeholder="Optional order note..."
                            className="w-full text-xs rounded-lg border border-slate-200 bg-white py-1.5 px-2.5"
                        />

                        <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1.5 text-xs">
                            <div className="flex justify-between text-slate-600">
                                <span>Subtotal</span>
                                <span className="tabular-nums font-medium">₹{subtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                                <span>Delivery Fee</span>
                                {deliveryFee <= 0 ? (
                                    <span className="font-bold text-emerald-600">FREE</span>
                                ) : (
                                    <span className="tabular-nums font-medium">₹{deliveryFee.toFixed(2)}</span>
                                )}
                            </div>
                            {offerDiscount > 0 && (
                                <div className="flex justify-between text-purple-600 font-medium">
                                    <span>Offer ({appliedOffer?.title})</span>
                                    <span className="tabular-nums">-₹{offerDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            {couponDiscount > 0 && (
                                <div className="flex justify-between text-emerald-600 font-medium">
                                    <span>Coupon ({appliedCoupon.code})</span>
                                    <span className="tabular-nums">-₹{couponDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            {pointsDiscount > 0 && (
                                <div className="flex justify-between text-amber-700 font-medium">
                                    <span>Loyalty Points ({activePointsUsed.toLocaleString()} pts)</span>
                                    <span className="tabular-nums">-₹{pointsDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-center text-sm font-extrabold text-slate-900 pt-1.5 border-t border-dashed border-slate-200">
                                <span>Order Total ({data.payment_method})</span>
                                <span className="text-base text-emerald-700 tabular-nums">
                                    ₹{grandTotal.toFixed(2)}
                                </span>
                            </div>
                        </div>

                        {data.payment_method === 'PAY_LATER' && payLaterSummary?.pay_later_enabled && (
                            <div className="rounded-xl border border-purple-200/80 bg-purple-50/40 p-3 text-xs space-y-1">
                                <div className="flex justify-between text-slate-600">
                                    <span>Available Credit</span>
                                    <span className="font-bold text-purple-700">{formatInr(payLaterSummary.available_credit)}</span>
                                </div>
                                <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-purple-200/60">
                                    <span>Pay Now</span>
                                    <span className="text-emerald-700">₹0.00</span>
                                </div>
                            </div>
                        )}
                    </div>
                    </div>

                    {/* Pinned Action Bar */}
                    <div className="shrink-0 p-3.5 bg-white border-t border-slate-200/80">
                        <div className="flex items-center gap-2">
                            {data.items.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('items', []);
                                        removeCoupon();
                                    }}
                                    className="px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition"
                                >
                                    Clear
                                </button>
                            )}
                            {needsMembership ? (
                                <button
                                    type="button"
                                    onClick={handleActivateMembership}
                                    disabled={activatingMembership}
                                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                                >
                                    <Crown className="w-4 h-4" />
                                    <span>
                                        {activatingMembership
                                            ? 'Opening Payment...'
                                            : `Activate Membership (Pay ₹${loyaltyConfig.membership_fee ?? 49}) →`}
                                    </span>
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={
                                        processing ||
                                        payingOnline ||
                                        !canPlaceOrder ||
                                        data.items.length === 0
                                    }
                                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold shadow-xs transition"
                                >
                                    <Zap className="w-4 h-4" />
                                    <span>
                                        {processing || payingOnline
                                            ? 'Processing...'
                                            : data.payment_method === 'ONLINE' && grandTotal > 0
                                            ? `Pay & Place Order • ₹${grandTotal.toFixed(2)}`
                                            : data.payment_method === 'PAY_LATER'
                                            ? 'Place Order — Pay Later'
                                            : `Place Quick Order • ₹${grandTotal.toFixed(2)}`}
                                    </span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </form>
        </RetailerLayout>
    );
}

