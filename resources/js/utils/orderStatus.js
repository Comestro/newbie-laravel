export function getOrderStatusClass(status) {
    const s = String(status?.value || status || '').toUpperCase();
    if (s === 'DELIVERED') return 'bg-emerald-50 text-emerald-800 border border-emerald-200/80';
    if (s === 'CANCELLED') return 'bg-rose-50 text-rose-700 border border-rose-200/80';
    if (s === 'SHIPPED') return 'bg-teal-50 text-teal-800 border border-teal-200/80';
    if (s === 'PROCESSING') return 'bg-amber-50 text-amber-800 border border-amber-200/80';
    if (s === 'CONFIRMED') return 'bg-sky-50 text-sky-800 border border-sky-200/80';
    return 'bg-amber-50/80 text-amber-800 border border-amber-200/70';
}

export function getPaymentStatusClass(status) {
    const s = String(status?.value || status || '').toUpperCase();
    if (s === 'PAID') return 'bg-emerald-50 text-emerald-800 border border-emerald-200/80';
    if (s === 'FAILED') return 'bg-rose-50 text-rose-700 border border-rose-200/80';
    if (s === 'REFUNDED') return 'bg-stone-100 text-stone-700 border border-stone-200';
    return 'bg-amber-50 text-amber-800 border border-amber-200/80';
}
