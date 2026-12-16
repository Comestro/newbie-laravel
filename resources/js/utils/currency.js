export function formatInr(value, showSign = false) {
    const num = Number(value || 0);
    const abs = Math.abs(num).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    if (num < 0) return `-₹${abs}`;
    if (showSign && num > 0) return `+₹${abs}`;
    return `₹${abs}`;
}

export function balanceMeta(balance) {
    const num = Number(balance || 0);
    if (num > 0) {
        return {
            label: 'Advance Available',
            badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            textClass: 'text-emerald-700',
            formatted: `+₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        };
    }
    if (num < 0) {
        return {
            label: 'Outstanding Due',
            badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
            textClass: 'text-rose-600',
            formatted: `-₹${Math.abs(num).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        };
    }
    return {
        label: 'Settled',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        textClass: 'text-slate-700',
        formatted: '₹0.00',
    };
}
