import React, { useEffect, useState } from 'react';

export default function DirectQtyInput({
    quantity,
    min = 1,
    max,
    onCommit,
    className = 'w-9 h-full bg-brand-800/40 text-white text-center text-xs font-bold border-x border-brand-500/40 focus:outline-none focus:bg-brand-800/70 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
}) {
    const [draft, setDraft] = useState(String(quantity));

    useEffect(() => {
        setDraft(String(quantity));
    }, [quantity]);

    const commit = () => {
        const parsed = parseInt(draft, 10);
        if (Number.isNaN(parsed) || parsed < 0) {
            setDraft(String(quantity));
            return;
        }
        if (parsed !== quantity) {
            onCommit(parsed - quantity);
        }
    };

    return (
        <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max || undefined}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.currentTarget.blur();
                }
            }}
            aria-label="Quantity"
            className={className}
        />
    );
}

