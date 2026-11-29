export function getOrderStatusClass(status) {
    const s = String(status?.value || status || '').toUpperCase();
    if (s === 'DELIVERED') return 'bg-emerald-50 text-emerald-700';
    if (s === 'CANCELLED') return 'bg-rose-50 text-rose-700';
    if (s === 'SHIPPED') return 'bg-indigo-50 text-indigo-700';
    if (s === 'PROCESSING') return 'bg-purple-50 text-purple-700';
    if (s === 'CONFIRMED') return 'bg-blue-50 text-blue-700';
    return 'bg-amber-50 text-amber-700';
}

export function getPaymentStatusClass(status) {
    const s = String(status?.value || status || '').toUpperCase();
    if (s === 'PAID') return 'bg-emerald-50 text-emerald-700';
    if (s === 'FAILED') return 'bg-rose-50 text-rose-700';
    if (s === 'REFUNDED') return 'bg-slate-100 text-slate-600';
    return 'bg-amber-50 text-amber-700';
}

