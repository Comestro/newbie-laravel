import React from 'react';
import { Link } from '@inertiajs/react';

const ACCENT_STYLES = {
    purple: 'bg-[#14532D] hover:bg-[#0D351D] text-white',
    forest: 'bg-[#14532D] hover:bg-[#0D351D] text-white',
    emerald: 'bg-[#166534] hover:bg-[#14532D] text-white',
    gold: 'bg-amber-600 hover:bg-amber-700 text-white',
};

export default function HeaderActionButton({
    href,
    onClick,
    icon: Icon,
    label,
    children,
    accent = 'purple',
    className = '',
}) {
    const accentClass = ACCENT_STYLES[accent] || ACCENT_STYLES.purple;
    const classes = `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-bold shadow-xs transition shrink-0 ${accentClass} ${className}`.trim();

    const content = (
        <>
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{label || children}</span>
        </>
    );

    if (href) {
        return (
            <Link href={href} className={classes}>
                {content}
            </Link>
        );
    }

    return (
        <button type="button" onClick={onClick} className={`${classes} cursor-pointer`}>
            {content}
        </button>
    );
}

