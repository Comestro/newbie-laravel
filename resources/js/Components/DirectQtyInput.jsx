import React, { useEffect, useState } from 'react';

export default function DirectQtyInput({
    quantity,
    min = 1,
    max,
    onCommit,
    className = 'w-11 bg-purple-700/60 text-white text-center text-xs font-semibold py-0.5 border-x border-purple-500/40 focus:outline-none focus:bg-purple-800/70 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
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

