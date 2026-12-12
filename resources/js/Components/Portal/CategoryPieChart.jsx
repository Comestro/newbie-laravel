import React, { useMemo, useState } from 'react';
import { PieChart } from 'lucide-react';

const PALETTE = [
    '#14532D', // deep forest
    '#D97706', // dairy gold
    '#166534', // pasture green
    '#B45309', // warm amber
    '#0F766E', // deep teal
    '#4D7C0F', // olive leaf
    '#92400E', // caramel
    '#57534E', // warm stone
];

export default function CategoryPieChart({ data = [] }) {
    const [hoveredIdx, setHoveredIdx] = useState(null);

    const items = useMemo(
        () => (Array.isArray(data) ? data.filter((d) => Number(d.amount) > 0) : []),
        [data]
    );

    const totalAmount = useMemo(
        () => items.reduce((sum, item) => sum + Number(item.amount || 0), 0),
        [items]
    );

    const radius = 56;
    const strokeWidth = 22;
    const circumference = 2 * Math.PI * radius;

    const slices = useMemo(() => {
        if (totalAmount <= 0) return [];
        let cumulative = 0;
        return items.map((item, idx) => {
            const value = Number(item.amount || 0);
            const pct = value / totalAmount;
            const dash = pct * circumference;
            const offset = -cumulative * circumference;
            cumulative += pct;
            return {
                ...item,
                color: PALETTE[idx % PALETTE.length],
                pct: Math.round(pct * 100),
                dash,
                offset,
            };
        });
    }, [items, totalAmount, circumference]);

    const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

    return (
        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs flex flex-col justify-between space-y-4 h-full">
            <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] flex items-center justify-center">
                    <PieChart className="w-4 h-4" />
                </div>
                <div>
                    <h3 className="font-display text-base font-semibold text-stone-900">Category Share</h3>
                    <p className="text-[11px] text-stone-500">Purchases by product category</p>
                </div>
            </div>

            {slices.length === 0 ? (
                <div className="py-12 text-center text-xs text-stone-400">
                    No category purchase data yet.
                </div>
            ) : (
                <>
                    {/* Donut SVG */}
                    <div className="relative flex items-center justify-center py-2">
                        <svg viewBox="0 0 160 160" className="w-44 h-44 -rotate-90">
                            <circle
                                cx="80"
                                cy="80"
                                r={radius}
                                fill="transparent"
                                stroke="#F4EFE6"
                                strokeWidth={strokeWidth}
                            />
                            {slices.map((slice, idx) => (
                                <circle
                                    key={slice.name}
                                    cx="80"
                                    cy="80"
                                    r={radius}
                                    fill="transparent"
                                    stroke={slice.color}
                                    strokeWidth={hoveredIdx === idx ? strokeWidth + 4 : strokeWidth}
                                    strokeDasharray={`${slice.dash} ${circumference}`}
                                    strokeDashoffset={slice.offset}
                                    className="cursor-pointer transition-all duration-150"
                                    onMouseEnter={() => setHoveredIdx(idx)}
                                    onMouseLeave={() => setHoveredIdx(null)}
                                />
                            ))}
                        </svg>

                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate max-w-[96px]">
                                {activeSlice ? activeSlice.name : 'Total'}
                            </span>
                            <span className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                                ₹
                                {(activeSlice ? activeSlice.amount : totalAmount).toLocaleString(
                                    'en-IN',
                                    { maximumFractionDigits: 0 }
                                )}
                            </span>
                            {activeSlice && (
                                <span className="text-[10px] font-bold text-emerald-600">
                                    {activeSlice.pct}% • {activeSlice.units} units
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Legend */}
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {slices.map((slice, idx) => (
                            <div
                                key={slice.name}
                                onMouseEnter={() => setHoveredIdx(idx)}
                                onMouseLeave={() => setHoveredIdx(null)}
                                className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition ${
                                    hoveredIdx === idx ? 'bg-slate-50' : ''
                                }`}
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: slice.color }}
                                    />
                                    <span className="font-semibold text-slate-700 truncate">
                                        {slice.name}
                                    </span>
                                </div>
                                <div className="text-right shrink-0 tabular-nums">
                                    <span className="font-bold text-slate-900">
                                        ₹{slice.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                    </span>
                                    <span className="ml-1.5 text-[10px] font-semibold text-slate-400">
                                        ({slice.pct}%)
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}

