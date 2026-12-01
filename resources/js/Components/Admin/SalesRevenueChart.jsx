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
    const primaryHex = isEmerald ? '#059669' : '#7c3aed';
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
        <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                                isEmerald ? 'bg-emerald-50 text-emerald-600' : 'bg-purple-50 text-purple-600'
                            }`}
                        >
                            <TrendingUp className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 mt-1.5 text-xs">
                        <span className="text-slate-500">
                            {metricLabel}:{' '}
                            <span className="font-extrabold text-slate-900">
                                ₹{periodRevenue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </span>
                        </span>
                        <span className="text-slate-500">
                            {countLabel}:{' '}
                            <span className="font-extrabold text-slate-900">
                                {periodOrders.toLocaleString('en-IN')} orders
                            </span>
                        </span>
                    </div>
                </div>

                {/* Range Tabs */}
                <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 self-start">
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
                            className={`px-3 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                                range === tab.key
                                    ? `bg-white shadow-2xs ${isEmerald ? 'text-emerald-700' : 'text-purple-700'}`
                                    : 'text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-5 text-[11px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${isEmerald ? 'bg-emerald-600' : 'bg-purple-600'}`} />
                    {metricLabel} (₹)
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-200 border border-blue-400" />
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
                                    stroke="#f1f5f9"
                                    strokeDasharray={t === 0 ? undefined : '4 4'}
                                />
                                <text
                                    x={pad.left - 8}
                                    y={y + 3.5}
                                    textAnchor="end"
                                    fontSize="10"
                                    fill="#94a3b8"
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
                            fill={hoveredIdx === idx ? '#60a5fa' : '#dbeafe'}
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
                                stroke="#cbd5e1"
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
                                        fill={hoveredIdx === idx ? '#475569' : '#94a3b8'}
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
                        className="pointer-events-none absolute top-2 z-10 rounded-xl bg-slate-900 text-white px-3 py-2 text-[11px] shadow-lg"
                        style={{
                            left: `${Math.min(78, Math.max(8, (activePoint.x / width) * 100))}%`,
                            transform: 'translateX(-50%)',
                        }}
                    >
                        <p className="font-bold text-slate-200 mb-1">{activePoint.label}</p>
                        <p className="flex items-center justify-between gap-3">
                            <span className="text-purple-300">Revenue:</span>
                            <span className="font-bold">₹{Number(activePoint.revenue).toLocaleString('en-IN')}</span>
                        </p>
                        <p className="flex items-center justify-between gap-3">
                            <span className="text-blue-300">Sales:</span>
                            <span className="font-bold">{activePoint.orders} orders</span>
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

