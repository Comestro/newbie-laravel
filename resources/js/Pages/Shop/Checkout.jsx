import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import ShopLayout from '../../Layouts/ShopLayout';
import AddressFormFields from '../../Components/Portal/AddressFormFields';
import { useCart } from '../../Context/CartContext';
import { openRazorpayCheckout } from '../../utils/razorpay';
import { ShieldAlert, Clock, AlertCircle, CreditCard, Banknote, Coins, Crown, Ticket, X } from 'lucide-react';

export default function Checkout({ addresses = [], deliveryCharge = 15, appliedOffer = null }) {
    const { auth, loyaltyConfig = {} } = usePage().props;
    const isRetailer = Boolean(auth?.user?.is_retailer);
    const isKycApproved = Boolean(auth?.user?.is_kyc_approved);
    const needsMembership = Boolean(auth?.user?.needs_membership);
    const canPlaceOrder = (!isRetailer || isKycApproved) && !needsMembership;

    const { items, subtotal } = useCart();
    const rawTotal = subtotal + deliveryCharge;

    const [couponInput, setCouponInput] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [applyingCoupon, setApplyingCoupon] = useState(false);

    const offerDiscount = appliedOffer ? Number(appliedOffer.discount || 0) : 0;
    const couponDiscount = appliedCoupon ? Number(appliedCoupon.discount || 0) : 0;
    const afterCouponTotal = Math.max(0, rawTotal - offerDiscount - couponDiscount);

    const userPoints = Number(auth?.user?.loyalty_points || 0);
    const pointsPerRupee = Math.max(1, Number(loyaltyConfig?.points_per_rupee || 100));
    const maxUsablePoints = Math.min(userPoints, Math.floor(afterCouponTotal * pointsPerRupee));

    const [usePoints, setUsePoints] = useState(false);
    const [pointsToUse, setPointsToUse] = useState(maxUsablePoints);

    const activePointsUsed = usePoints
        ? Math.max(0, Math.min(Number(pointsToUse) || 0, maxUsablePoints))
        : 0;
    const pointsDiscount = Number((activePointsUsed / pointsPerRupee).toFixed(2));
    const grandTotal = Math.max(0, Number((afterCouponTotal - pointsDiscount).toFixed(2)));

    const defaultAddress = addresses.find((a) => a.is_default) || addresses[0];
    const [selectedAddressId, setSelectedAddressId] = useState(defaultAddress?.id || null);
    const [paymentMethod, setPaymentMethod] = useState('COD');
    const [placingOrder, setPlacingOrder] = useState(false);
    const [showAddressForm, setShowAddressForm] = useState(addresses.length === 0);
    const [editingAddressId, setEditingAddressId] = useState(null);

    const { data, setData, post, processing, errors, reset } = useForm({
        id: null,
        label: isRetailer ? 'Shop' : 'Home',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        pincode: '',
        is_default: true,
    });

    const handleEditAddress = (addr) => {
        setEditingAddressId(addr.id);
        setData({
            id: addr.id,
            label: addr.label || 'Home',
            phone: addr.phone || '',
            line1: addr.line1 || '',
            line2: addr.line2 || '',
            city: addr.city || '',
            state: addr.state || '',
            pincode: addr.pincode || '',
            is_default: addr.is_default || false,
        });
        setShowAddressForm(true);
    };

    const handleAddNewAddress = () => {
        setEditingAddressId(null);
        reset();
        setShowAddressForm(true);
    };

    const handleSaveAddress = (e) => {
        e.preventDefault();
        post(route('myaddresses.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setShowAddressForm(false);
                setEditingAddressId(null);
                reset();
            },
        });
    };

    const loadRazorpayScript = () => {
        if (window.Razorpay) return Promise.resolve(true);
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handleApplyCoupon = async (e) => {
        e.preventDefault();
        if (!couponInput.trim()) return;
        setApplyingCoupon(true);
        try {
            const { data } = await axios.post(route('checkout.coupon'), { code: couponInput.trim() });
            setAppliedCoupon(data);
            toast.success(data.message || `Coupon ${data.code} applied!`);
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Invalid coupon code.');
        } finally {
            setApplyingCoupon(false);
        }
    };

    const handleRemoveCoupon = () => {
        setAppliedCoupon(null);
        setCouponInput('');
    };

    const handlePlaceOrder = async () => {
        if (needsMembership) {
            toast.error('Please activate your membership plan before placing an order.');
            return;
        }

        if (!canPlaceOrder) {
            toast.error('Retailer KYC approval is required before you can place orders.');
            return;
        }

        if (!selectedAddressId) {
            toast.error('Please select or add a delivery address.');
            return;
        }

        if (paymentMethod === 'COD' || grandTotal <= 0) {
            setPlacingOrder(true);
            router.post(route('checkout.place-order'), {
                address_id: selectedAddressId,
                payment_method: 'COD',
                points_to_use: activePointsUsed,
                coupon_code: appliedCoupon?.code || null,
            }, {
                onFinish: () => setPlacingOrder(false),
            });
            return;
        }

        setPlacingOrder(true);
        try {
            const { data: orderData } = await axios.post(route('checkout.razorpay-order'), {
                address_id: selectedAddressId,
                points_to_use: activePointsUsed,
                coupon_code: appliedCoupon?.code || null,
            });

            if (orderData.free) {
                router.post(route('checkout.place-order'), {
                    address_id: selectedAddressId,
                    payment_method: 'COD',
                    points_to_use: activePointsUsed,
                    coupon_code: appliedCoupon?.code || null,
                }, {
                    onFinish: () => setPlacingOrder(false),
                });
                return;
            }

            const selectedAddress = addresses.find((a) => a.id === selectedAddressId);

            await openRazorpayCheckout({
                orderData,
                description: 'Order Payment',
                prefill: {
                    name: auth?.user?.name || '',
                    email: auth?.user?.email || '',
                    contact: selectedAddress?.phone || auth?.user?.phone || '',
                },
                onDismiss: () => setPlacingOrder(false),
                onFailure: (msg) => {
                    toast.error(msg);
                    setPlacingOrder(false);
                },
                onSuccess: (response) => {
                    router.post(route('checkout.place-order'), {
                        address_id: selectedAddressId,
                        payment_method: 'ONLINE',
                        points_to_use: activePointsUsed,
                        coupon_code: appliedCoupon?.code || null,
                        ...response,
                    }, {
                        onFinish: () => setPlacingOrder(false),
                    });
                },
            });
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Unable to start payment. Please try again.');
            setPlacingOrder(false);
        }
    };

    return (
        <ShopLayout>
            <Head title="Checkout - Newbie Service" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2 border-b border-[#E6DFD3]">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#14532D]">Fresh Dairy Checkout</p>
                        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-stone-900">Complete Your Order</h1>
                    </div>
                    <Link href="/" className="text-xs font-bold text-[#14532D] hover:underline">
                        &larr; Continue shopping
                    </Link>
                </div>

                {/* Membership Required Notice Banner */}
                {needsMembership && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-3 shadow-xs">
                        <Crown className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <p className="font-bold text-xs text-amber-950">Monthly Membership Required</p>
                            <p className="text-[11px] text-amber-900/90 mt-0.5">
                                Pay <span className="font-bold">₹{loyaltyConfig.membership_fee ?? 49}/month</span> to keep your membership active to place orders and receive{' '}
                                <span className="font-bold">
                                    {(auth?.user?.membership_paid_at
                                        ? Math.round(Number(loyaltyConfig.membership_fee ?? 49) * Number(loyaltyConfig.points_per_rupee ?? 100))
                                        : Number(loyaltyConfig.membership_bonus_points ?? 5000)
                                    ).toLocaleString()}{' '}
                                    loyalty points
                                </span>{' '}
                                instantly.
                            </p>
                            <Link
                                href="/loyalty"
                                className="inline-flex items-center gap-1 mt-2.5 px-3.5 py-1.5 rounded-xl bg-[#14532D] hover:bg-[#0D351D] text-white text-xs font-bold transition"
                            >
                                Activate Membership &rarr;
                            </Link>
                        </div>
                    </div>
                )}

                {/* Retailer KYC Notice Banner */}
                {isRetailer && !isKycApproved && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-xs">
                        <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                            <p className="font-bold text-xs text-amber-900">Retailer KYC Approval Required</p>
                            <p className="text-[11px] text-amber-800 mt-0.5">
                                {auth?.user?.apply_status === 'REJECTED'
                                    ? `Your KYC application was rejected (${auth?.user?.kyc_reject_reason || 'Please upload valid documents'}). Please re-submit your documents.`
                                    : auth?.user?.apply_status === 'PENDING'
                                    ? 'Your KYC documents are currently under review by our admin team. You can view products and add items to cart, but order placement will unlock once verified.'
                                    : 'As a retailer, you must submit and receive KYC approval before placing orders.'}
                            </p>
                            <Link
                                href="/apply-to-retailer"
                                className="inline-flex items-center gap-1 mt-2 text-xs font-bold text-[#14532D] hover:text-[#0D351D] underline"
                            >
                                {auth?.user?.apply_status ? 'Check / Resubmit KYC Status' : 'Complete KYC Verification'} &rarr;
                            </Link>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    {/* LEFT SECTION: Order Items -> Delivery Address -> Payment Method */}
                    <div className="lg:col-span-2 space-y-5">
                        {/* Order Items */}
                        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                            <div className="flex items-center gap-2.5 mb-3.5">
                                <span className="w-6 h-6 rounded-full bg-[#EDF5F0] text-[#14532D] text-xs font-extrabold flex items-center justify-center">1</span>
                                <h2 className="font-display text-lg font-semibold text-stone-900">Order Items</h2>
                            </div>
                            <ul className="divide-y divide-[#EFE9DE]">
                                {items.map((item) => (
                                    <li key={item.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                                        <div className="w-14 h-14 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] flex items-center justify-center overflow-hidden shrink-0">
                                            {item.image_url ? (
                                                <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-lg">🥛</span>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-bold text-xs text-stone-900">
                                                {item.name ? item.name.split(' - ')[0] : ''}
                                            </p>
                                            <p className="text-[11px] text-stone-500 mt-0.5">{item.unit_size}</p>
                                            <p className="font-extrabold text-xs text-stone-900 mt-1 tabular-nums">₹{item.price}</p>
                                        </div>
                                        <div className="text-xs font-bold text-stone-700 tabular-nums">
                                            × {item.quantity}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Delivery Address */}
                        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                            <div className="flex justify-between items-center mb-3.5">
                                <div className="flex items-center gap-2.5">
                                    <span className="w-6 h-6 rounded-full bg-[#EDF5F0] text-[#14532D] text-xs font-extrabold flex items-center justify-center">2</span>
                                    <h2 className="font-display text-lg font-semibold text-stone-900">Delivery Address</h2>
                                </div>
                                {!showAddressForm && (
                                    <button
                                        type="button"
                                        onClick={handleAddNewAddress}
                                        className="text-xs font-bold text-[#14532D] hover:text-[#0D351D] cursor-pointer"
                                    >
                                        + Add New Address
                                    </button>
                                )}
                            </div>

                            <div className="space-y-2.5">
                                {!showAddressForm && (
                                    <>
                                        {addresses.length === 0 ? (
                                            <div className="text-center py-8 bg-[#FAF7F2] rounded-xl border border-[#EFE9DE]">
                                                <p className="text-xs text-stone-500 mb-2">No saved addresses found.</p>
                                                <button
                                                    type="button"
                                                    onClick={handleAddNewAddress}
                                                    className="text-xs font-bold text-[#14532D] cursor-pointer"
                                                >
                                                    + Add Delivery Address
                                                </button>
                                            </div>
                                        ) : (
                                            addresses.map((address) => (
                                                <div
                                                    key={address.id}
                                                    className={`group flex items-start justify-between gap-3 p-3.5 rounded-xl border transition ${
                                                        selectedAddressId === address.id
                                                            ? 'border-[#14532D] bg-[#EDF5F0]/55'
                                                            : 'border-[#E6DFD3] bg-white hover:border-stone-400'
                                                    }`}
                                                >
                                                    <label className="flex gap-3 cursor-pointer flex-1">
                                                        <input
                                                            type="radio"
                                                            name="delivery_address"
                                                            value={address.id}
                                                            checked={selectedAddressId === address.id}
                                                            onChange={() => setSelectedAddressId(address.id)}
                                                            className="mt-1 accent-[#14532D]"
                                                        />

                                                        <div className="text-xs leading-relaxed">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <span className="font-bold text-stone-900">{auth?.user?.name}</span>
                                                                <span
                                                                    className={`text-[9px] uppercase font-bold tracking-wide px-1.5 py-0.5 rounded ${
                                                                        address.label === 'Home'
                                                                            ? 'bg-[#EDF5F0] text-[#14532D]'
                                                                            : address.label === 'Shop'
                                                                            ? 'bg-amber-100 text-amber-900'
                                                                            : 'bg-stone-100 text-stone-700'
                                                                    }`}
                                                                >
                                                                    {address.label}
                                                                </span>
                                                            </div>
                                                            <p className="text-stone-600 capitalize">
                                                                {address.line1}{address.line2 ? `, ${address.line2}` : ''}
                                                            </p>
                                                            <p className="text-stone-600 capitalize">
                                                                {address.city}, {address.state} - {address.pincode}
                                                            </p>
                                                            <p className="mt-1 font-medium text-stone-500">
                                                                📞 {address.phone}
                                                            </p>
                                                        </div>
                                                    </label>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditAddress(address)}
                                                        className="text-xs font-bold text-[#14532D] hover:text-[#0D351D] cursor-pointer"
                                                    >
                                                        Edit
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </>
                                )}

                                {/* Form */}
                                {showAddressForm && (
                                    <form onSubmit={handleSaveAddress} className="mt-4 pt-4 border-t border-[#EFE9DE] space-y-4">
                                        <AddressFormFields
                                            data={data}
                                            setData={setData}
                                            errors={errors}
                                            showLabel={true}
                                            showPhone={true}
                                            isRetailer={isRetailer}
                                        />

                                        <div className="flex gap-2 pt-1">
                                            <button
                                                type="submit"
                                                disabled={processing}
                                                className="flex-1 bg-[#14532D] hover:bg-[#0D351D] disabled:opacity-60 text-white py-2.5 rounded-xl font-bold text-xs transition cursor-pointer"
                                            >
                                                {processing ? 'Saving...' : editingAddressId ? 'Update Address' : 'Save Address'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowAddressForm(false);
                                                    setEditingAddressId(null);
                                                }}
                                                className="flex-1 border border-[#E6DFD3] py-2.5 rounded-xl font-semibold text-xs text-stone-700 hover:bg-[#F4EFE6] transition cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs space-y-2.5">
                            <div className="flex items-center gap-2.5 mb-3">
                                <span className="w-6 h-6 rounded-full bg-[#EDF5F0] text-[#14532D] text-xs font-extrabold flex items-center justify-center">3</span>
                                <h2 className="font-display text-lg font-semibold text-stone-900">Payment Method</h2>
                            </div>

                            <label
                                onClick={() => setPaymentMethod('COD')}
                                className={`flex items-center justify-between gap-3 p-3.5 border rounded-xl cursor-pointer transition ${
                                    paymentMethod === 'COD'
                                        ? 'border-[#14532D] bg-[#EDF5F0]/55'
                                        : 'border-[#E6DFD3] hover:border-stone-400 bg-white'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <input
                                        type="radio"
                                        name="payment_method"
                                        checked={paymentMethod === 'COD'}
                                        onChange={() => setPaymentMethod('COD')}
                                        className="accent-[#14532D]"
                                    />
                                    <div>
                                        <span className="font-bold text-xs text-stone-900 block">Cash on Delivery</span>
                                        <span className="text-[11px] text-stone-500">Pay with cash when your order arrives</span>
                                    </div>
                                </div>
                                <Banknote className="w-4 h-4 text-stone-600" />
                            </label>

                            <label
                                onClick={() => setPaymentMethod('ONLINE')}
                                className={`flex items-center justify-between gap-3 p-3.5 border rounded-xl cursor-pointer transition ${
                                    paymentMethod === 'ONLINE'
                                        ? 'border-[#14532D] bg-[#EDF5F0]/55'
                                        : 'border-[#E6DFD3] hover:border-stone-400 bg-white'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <input
                                        type="radio"
                                        name="payment_method"
                                        checked={paymentMethod === 'ONLINE'}
                                        onChange={() => setPaymentMethod('ONLINE')}
                                        className="accent-[#14532D]"
                                    />
                                    <div>
                                        <span className="font-bold text-xs text-stone-900 block">Pay Online (Razorpay)</span>
                                        <span className="text-[11px] text-stone-500">UPI, Debit / Credit Card, NetBanking</span>
                                    </div>
                                </div>
                                <CreditCard className="w-4 h-4 text-[#14532D]" />
                            </label>
                        </div>
                    </div>

                    {/* RIGHT SECTION: Apply Coupon -> Loyalty Points -> Price Summary */}
                    <div className="space-y-5 lg:sticky lg:top-24">
                        {/* Apply Coupon */}
                        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs space-y-3">
                            <div className="flex items-center gap-2">
                                <Ticket className="w-4 h-4 text-[#14532D]" />
                                <h2 className="font-display text-base font-semibold text-stone-900">Apply Coupon</h2>
                            </div>

                            {appliedCoupon ? (
                                <div className="flex items-center justify-between p-3 rounded-xl bg-[#EDF5F0] border border-[#D5E8DC]">
                                    <div>
                                        <span className="font-mono font-bold text-xs text-[#14532D]">{appliedCoupon.code}</span>
                                        <span className="text-xs text-emerald-800 ml-2">
                                            (-₹{Number(appliedCoupon.discount).toFixed(2)} saved)
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleRemoveCoupon}
                                        className="p-1 text-[#14532D] hover:bg-[#D5E8DC] rounded-lg cursor-pointer"
                                        aria-label="Remove coupon"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={couponInput}
                                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                                        placeholder="Enter promo code"
                                        className="min-w-0 flex-1 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] px-3 py-2 text-xs font-mono uppercase text-stone-900 focus:bg-white focus:border-[#14532D] focus:ring-1 focus:ring-[#14532D] focus:outline-none"
                                    />
                                    <button
                                        type="submit"
                                        disabled={applyingCoupon || !couponInput.trim()}
                                        className="px-4 py-2 bg-[#14532D] hover:bg-[#0D351D] disabled:opacity-50 text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
                                    >
                                        {applyingCoupon ? 'Applying...' : 'Apply'}
                                    </button>
                                </form>
                            )}
                        </div>

                        {/* Loyalty Points Redemption */}
                        {userPoints > 0 && (
                            <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Coins className="w-4 h-4 text-amber-600" />
                                        <h2 className="font-display text-base font-semibold text-stone-900">Use Loyalty Points</h2>
                                    </div>
                                    <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full">
                                        {userPoints.toLocaleString()} pts (₹{(userPoints / pointsPerRupee).toFixed(2)})
                                    </span>
                                </div>

                                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] cursor-pointer">
                                    <div className="flex items-center gap-2.5">
                                        <input
                                            type="checkbox"
                                            checked={usePoints}
                                            onChange={(e) => {
                                                setUsePoints(e.target.checked);
                                                if (e.target.checked) setPointsToUse(maxUsablePoints);
                                            }}
                                            className="rounded accent-[#14532D]"
                                        />
                                        <span className="text-xs font-semibold text-stone-800">
                                            Redeem points ({pointsPerRupee} pts = ₹1)
                                        </span>
                                    </div>
                                    {usePoints && (
                                        <span className="text-xs font-bold text-[#14532D] shrink-0">-₹{pointsDiscount.toFixed(2)}</span>
                                    )}
                                </label>

                                {usePoints && (
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <label className="text-xs text-stone-500 font-medium">Points:</label>
                                        <input
                                            type="number"
                                            min="0"
                                            max={maxUsablePoints}
                                            value={pointsToUse}
                                            onChange={(e) => setPointsToUse(Math.max(0, Math.min(Number(e.target.value) || 0, maxUsablePoints)))}
                                            className="w-28 rounded-lg border border-[#E6DFD3] px-2.5 py-1 text-xs font-bold text-stone-900 focus:border-[#14532D] focus:outline-none"
                                        />
                                        <span className="text-[11px] text-stone-400">Max: {maxUsablePoints.toLocaleString()}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Price Summary */}
                        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs">
                            <h2 className="font-display text-lg font-semibold text-stone-900 mb-3.5">Price Summary</h2>

                            <div className="space-y-2.5 text-xs text-stone-600">
                                <div className="flex justify-between">
                                    <span>Items Total</span>
                                    <span className="font-semibold text-stone-900 tabular-nums">₹{subtotal.toLocaleString()}</span>
                                </div>

                                <div className="flex justify-between">
                                    <span>Delivery Fee</span>
                                    {Number(deliveryCharge) <= 0 ? (
                                        <span className="font-bold text-[#14532D]">FREE</span>
                                    ) : (
                                        <span className="font-semibold text-stone-900 tabular-nums">₹{deliveryCharge}</span>
                                    )}
                                </div>

                                {offerDiscount > 0 && (
                                    <div className="flex justify-between text-[#14532D]">
                                        <span>Offer ({appliedOffer.title})</span>
                                        <span className="font-semibold tabular-nums">-₹{offerDiscount.toFixed(2)}</span>
                                    </div>
                                )}

                                {couponDiscount > 0 && (
                                    <div className="flex justify-between text-[#14532D]">
                                        <span>Coupon ({appliedCoupon.code})</span>
                                        <span className="font-semibold tabular-nums">-₹{couponDiscount.toFixed(2)}</span>
                                    </div>
                                )}

                                {pointsDiscount > 0 && (
                                    <div className="flex justify-between text-[#14532D]">
                                        <span>Loyalty Discount ({activePointsUsed.toLocaleString()} pts)</span>
                                        <span className="font-semibold tabular-nums">-₹{pointsDiscount.toFixed(2)}</span>
                                    </div>
                                )}

                                <div className="border-t border-[#EFE9DE] pt-3 flex justify-between text-sm font-extrabold text-stone-900 tabular-nums">
                                    <span>Grand Total</span>
                                    <span>₹{grandTotal.toLocaleString()}</span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handlePlaceOrder}
                                disabled={!selectedAddressId || !canPlaceOrder || placingOrder}
                                className={`w-full mt-5 py-3.5 rounded-xl font-bold text-xs transition shadow-xs ${
                                    selectedAddressId && canPlaceOrder && !placingOrder
                                        ? 'bg-[#14532D] hover:bg-[#0D351D] text-white cursor-pointer'
                                        : 'bg-[#F4EFE6] text-stone-400 cursor-not-allowed'
                                }`}
                            >
                                {needsMembership
                                    ? 'Membership Required to Place Order'
                                    : !canPlaceOrder
                                    ? 'KYC Approval Required to Place Order'
                                    : placingOrder
                                    ? 'Processing...'
                                    : grandTotal <= 0
                                    ? 'Place Order (Paid with Points) →'
                                    : paymentMethod === 'ONLINE'
                                    ? `Pay ₹${grandTotal.toLocaleString()} & Place Order →`
                                    : 'Place Order →'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </ShopLayout>
    );
}
