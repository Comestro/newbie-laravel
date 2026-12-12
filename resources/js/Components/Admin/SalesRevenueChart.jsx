import React, { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';

export default function SalesRevenueChart({
    charts = {},
    title = 'Sales & Revenue',
    metricLabel = 'Revenue',
    countLabel = 'Sales',
    accent = 'purple',
}) {
    const isEmerald = accent === 'emerald';
    const primaryHex = '#14532D';
    const [range, setRange] = useState('7d');
    const [hoveredIdx, setHoveredIdx] = useState(null);

    const data = useMemo(() => {
        const list = charts[range];
        return Array.isArray(list) ? list : [];
    }, [charts, range]);

    const periodRevenue = useMemo(
        () => data.reduce((sum, d) => sum + Number(d.revenue || 0), 0),
        [data]
    );
    const periodOrders = useMemo(
        () => data.reduce((sum, d) => sum + Number(d.orders || 0), 0),
        [data]
    );

    const width = 680;
    const height = 240;
    const pad = { top: 20, right: 18, bottom: 32, left: 52 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;

    const maxRevenue = Math.max(100, ...data.map((d) => Number(d.revenue || 0)));
    const maxOrders = Math.max(1, ...data.map((d) => Number(d.orders || 0)));

    const formatCurrencyShort = (val) => {
        if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
        if (val >= 1000) return `₹${(val / 1000).toFixed(1)}k`;
        return `₹${Math.round(val)}`;
    };

    const points = data.map((d, i) => {
        const x = data.length > 1
            ? pad.left + (i / (data.length - 1)) * innerW
            : pad.left + innerW / 2;
        const revY = pad.top + innerH - (Number(d.revenue || 0) / maxRevenue) * innerH;
        const barH = (Number(d.orders || 0) / maxOrders) * (innerH * 0.45);
        return {
            ...d,
            x,
            revY,
            barH,
            barY: pad.top + innerH - barH,
        };
    });

    const linePath = points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.revY.toFixed(1)}`)
        .join(' ');

    const areaPath = points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1];
    const barWidth = Math.max(6, Math.min(20, innerW / Math.max(1, data.length * 2.2)));

    const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

    const shouldShowLabel = (idx) => {
        if (data.length <= 12) return true;
        if (idx === 0 || idx === data.length - 1) return true;
        return idx % 5 === 0;
    };

    return (
        <div className="bg-[#FFFDF9] rounded-2xl border border-[#E6DFD3] p-5 shadow-xs space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#EDF5F0] text-[#14532D] border border-[#D5E8DC] flex items-center justify-center">
                            <TrendingUp className="w-4 h-4" />
                        </div>
                        <h3 className="font-display text-base font-semibold text-stone-900">{title}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs">
                        <span className="text-stone-500">
                            {metricLabel}:{' '}
                            <span className="font-extrabold text-stone-900 tabular-nums">
                                ₹{periodRevenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                        </span>
                        <span className="text-stone-500">
                            {countLabel}:{' '}
                            <span className="font-extrabold text-stone-900 tabular-nums">
                                {periodOrders.toLocaleString('en-IN')} orders
                            </span>
                        </span>
                    </div>
                </div>

                {/* Range Tabs */}
                <div className="inline-flex items-center rounded-xl bg-[#F4EFE6] p-1 self-start border border-[#E6DFD3]">
                    {[
                        { key: '7d', label: '7D' },
                        { key: '30d', label: '30D' },
                        { key: '12m', label: '12M' },
                    ].map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => {
                                setRange(tab.key);
                                setHoveredIdx(null);
                            }}
                            className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                range === tab.key
                                    ? 'bg-[#FFFDF9] shadow-2xs text-[#14532D]'
                                    : 'text-stone-500 hover:text-stone-900'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-5 text-[11px] font-semibold text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#14532D]" />
                    {metricLabel} (₹)
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-200 border border-amber-400" />
                    Orders (Sales)
                </span>
            </div>

            {/* Chart SVG */}
            <div className="relative w-full">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="w-full h-56 sm:h-64 overflow-visible select-none"
                    onMouseLeave={() => setHoveredIdx(null)}
                >
                    <defs>
                        <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={primaryHex} stopOpacity="0.22" />
                            <stop offset="100%" stopColor={primaryHex} stopOpacity="0.01" />
                        </linearGradient>
                    </defs>

                    {/* Gridlines & Y-Axis Labels */}
                    {yTicks.map((t) => {
                        const y = pad.top + innerH * (1 - t);
                        return (
                            <g key={t}>
                                <line
                                    x1={pad.left}
                                    y1={y}
                                    x2={width - pad.right}
                                    y2={y}
                                    stroke="#EFE9DE"
                                    strokeDasharray={t === 0 ? undefined : '4 4'}
                                />
                                <text
                                    x={pad.left - 8}
                                    y={y + 3.5}
                                    textAnchor="end"
                                    fontSize="10"
                                    fill="#78716C"
                                    fontWeight="600"
                                >
                                    {formatCurrencyShort(maxRevenue * t)}
                                </text>
                            </g>
                        );
                    })}

                    {/* Order Volume Bars */}
                    {points.map((p, idx) => (
                        <rect
                            key={`bar-${idx}`}
                            x={p.x - barWidth / 2}
                            y={p.barY}
                            width={barWidth}
                            height={Math.max(0, p.barH)}
                            rx="3"
                            fill={hoveredIdx === idx ? '#F59E0B' : '#FDE68A'}
                            className="transition-colors duration-150"
                        />
                    ))}

                    {/* Revenue Area & Line */}
                    {areaPath && <path d={areaPath} fill="url(#revAreaGrad)" />}
                    {linePath && (
                        <path
                            d={linePath}
                            fill="none"
                            stroke={primaryHex}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    )}

                    {/* Hover Guide Line & Active Point */}
                    {activePoint && (
                        <>
                            <line
                                x1={activePoint.x}
                                y1={pad.top}
                                x2={activePoint.x}
                                y2={pad.top + innerH}
                                stroke="#D6CCBC"
                                strokeDasharray="3 3"
                            />
                            <circle
                                cx={activePoint.x}
                                cy={activePoint.revY}
                                r="5"
                                fill={primaryHex}
                                stroke="#ffffff"
                                strokeWidth="2.5"
                            />
                        </>
                    )}

                    {/* X-Axis Labels & Hover Hitboxes */}
                    {points.map((p, idx) => {
                        const sliceW = points.length > 1 ? innerW / (points.length - 1) : innerW;
                        return (
                            <g key={`x-${idx}`}>
                                {shouldShowLabel(idx) && (
                                    <text
                                        x={p.x}
                                        y={height - 8}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fill={hoveredIdx === idx ? '#44403C' : '#78716C'}
                                        fontWeight={hoveredIdx === idx ? '700' : '500'}
                                    >
                                        {p.label}
                                    </text>
                                )}
                                <rect
                                    x={p.x - sliceW / 2}
                                    y={pad.top}
                                    width={sliceW}
                                    height={innerH + pad.bottom}
                                    fill="transparent"
                                    className="cursor-crosshair"
                                    onMouseEnter={() => setHoveredIdx(idx)}
                                />
                            </g>
                        );
                    })}
                </svg>

                {/* Floating Tooltip */}
                {activePoint && (
                    <div
                        className="pointer-events-none absolute top-2 z-10 rounded-xl bg-[#0D351D] text-white px-3 py-2 text-[11px] shadow-lg border border-emerald-800"
                        style={{
                            left: `${Math.min(78, Math.max(8, (activePoint.x / width) * 100))}%`,
                            transform: 'translateX(-50%)',
                        }}
                    >
                        <p className="font-bold text-amber-200 mb-1">{activePoint.label}</p>
                        <p className="flex items-center justify-between gap-3">
                            <span className="text-emerald-200">Revenue:</span>
                            <span className="font-bold tabular-nums">₹{Number(activePoint.revenue).toLocaleString('en-IN')}</span>
                        </p>
                        <p className="flex items-center justify-between gap-3">
                            <span className="text-amber-200">Sales:</span>
                            <span className="font-bold tabular-nums">{activePoint.orders} orders</span>
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

