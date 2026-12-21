import React, { useState } from 'react';

export function PerformanceChart({ data = [], metric = 'revenue', chartType = 'line', formatValue }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data.length) {
    return (
      <div className="h-72 flex items-center justify-center text-sm text-slate-400">
        No timeline data available.
      </div>
    );
  }

  const width = 1200;
  const height = 340;
  const pad = { top: 20, right: 20, bottom: 36, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const values = data.map((d) => Number(d[metric] || 0));
  const rawMax = Math.max(...values, 1);
  const niceMax = Math.ceil((rawMax * 1.15) / 4) * 4;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMax * f));

  const xStep = data.length > 1 ? plotW / (data.length - 1) : plotW;
  const getX = (i) => pad.left + (data.length > 1 ? i * xStep : plotW / 2);
  const getY = (v) => pad.top + plotH - (v / niceMax) * plotH;

  const linePath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(Number(d[metric] || 0)).toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${getX(data.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const xLabelStride = Math.max(1, Math.floor(data.length / 10));
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;
  const barW = Math.max(2, Math.min(20, plotW / data.length - 1));

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
        <defs>
          <linearGradient id="ytAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity="0.35" />
            <stop offset="95%" stopColor="#ef4444" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed grid */}
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={pad.left - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[11px]"
              >
                {tick.toLocaleString()}
              </text>
            </g>
          );
        })}

        {/* Vertical dashed grid & X labels */}
        {data.map((d, i) => {
          if (i % xLabelStride !== 0 && i !== data.length - 1) return null;
          const x = getX(i);
          return (
            <g key={d.date}>
              <line
                x1={x}
                x2={x}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="currentColor"
                className="text-slate-100 dark:text-slate-800/70"
                strokeDasharray="3 3"
              />
              <text x={x} y={height - 10} textAnchor="middle" className="fill-slate-400 text-[10px]">
                {d.date}
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={pad.top + plotH}
          y2={pad.top + plotH}
          stroke="currentColor"
          className="text-slate-300 dark:text-slate-700"
        />

        {chartType === 'line' ? (
          <>
            <path d={areaPath} fill="url(#ytAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          data.map((d, i) => {
            const val = Number(d[metric] || 0);
            const h = (val / niceMax) * plotH;
            return (
              <rect
                key={d.date}
                x={getX(i) - barW / 2}
                y={pad.top + plotH - h}
                width={barW}
                height={Math.max(2, h)}
                rx="4"
                className={hoverIdx === i ? 'fill-red-600' : 'fill-red-400/85'}
              />
            );
          })
        )}

        {/* Hover indicator */}
        {hovered && (
          <g>
            <line
              x1={getX(hoverIdx)}
              x2={getX(hoverIdx)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="#ef4444"
              strokeDasharray="4 4"
              strokeOpacity="0.6"
            />
            <circle
              cx={getX(hoverIdx)}
              cy={getY(Number(hovered[metric] || 0))}
              r="4.5"
              fill="#ef4444"
              stroke="#ffffff"
              strokeWidth="2"
            />
          </g>
        )}

        {/* Invisible hover targets */}
        {data.map((d, i) => (
          <rect
            key={`hit-${d.date}`}
            x={getX(i) - xStep / 2}
            y={pad.top}
            width={Math.max(4, xStep)}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
          />
        ))}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute top-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 px-3 py-2 text-xs shadow-lg"
          style={{
            left: `${Math.min(78, Math.max(8, ((getX(hoverIdx) / width) * 100) - 6))}%`,
          }}
        >
          <p className="font-semibold text-slate-800 dark:text-slate-100">{hovered.date}</p>
          <p className="mt-0.5 text-red-600 dark:text-red-400 font-bold">
            {formatValue ? formatValue(hovered[metric]) : Number(hovered[metric] || 0).toLocaleString()}
          </p>
        </div>
      )}
    </div>
  );
}
