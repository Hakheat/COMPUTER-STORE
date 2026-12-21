import React from 'react';

export function DailyBreakdownChart({ data = [] }) {
  const width = 560;
  const height = 230;
  const pad = { top: 14, right: 12, bottom: 28, left: 32 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    4,
    ...data.flatMap((d) => [d.orders || 0, d.payments || 0, d.repairs || 0])
  );
  const yTicks = [0, 0.33, 0.66, 1].map((f) => Math.round(maxVal * f));
  const groupW = data.length ? plotW / data.length : plotW;
  const barW = Math.max(2, Math.min(5, groupW / 4.2));
  const stride = Math.max(1, Math.floor(data.length / 6));

  return (
    <div className="space-y-3">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {yTicks.map((tick) => {
          const y = pad.top + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-slate-100 dark:text-slate-800"
                strokeDasharray="3 3"
              />
              <text x={pad.left - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px]">
                {tick}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = pad.left + i * groupW + groupW / 2;
          const series = [
            { val: d.orders || 0, color: '#10b981', offset: -barW - 1 },
            { val: d.payments || 0, color: '#3b82f6', offset: 0 },
            { val: d.repairs || 0, color: '#8b5cf6', offset: barW + 1 },
          ];
          return (
            <g key={d.date}>
              {series.map((s, idx) => {
                const h = (s.val / maxVal) * plotH;
                return (
                  <rect
                    key={idx}
                    x={cx + s.offset - barW / 2}
                    y={pad.top + plotH - h}
                    width={barW}
                    height={Math.max(1, h)}
                    rx="1.5"
                    fill={s.color}
                  />
                );
              })}
              {i % stride === 0 && (
                <text x={cx} y={height - 8} textAnchor="middle" className="fill-slate-400 text-[9px]">
                  {d.date.slice(5)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex items-center justify-center gap-5 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Orders</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />Payments</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet-500" />Repairs</span>
      </div>
    </div>
  );
}

export function SourcesDonutChart({ sources = [] }) {
  const total = sources.reduce((s, x) => s + Number(x.value || 0), 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="space-y-5">
      <div className="flex justify-center pt-2">
        <svg viewBox="0 0 150 150" className="w-40 h-40 -rotate-90 drop-shadow-sm">
          {sources.map((s) => {
            const frac = Number(s.value || 0) / total;
            const dash = Math.max(2, frac * c - 2);
            const el = (
              <circle
                key={s.label}
                cx="75"
                cy="75"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="22"
                className="transition-opacity duration-200 hover:opacity-80 cursor-pointer"
                strokeDasharray={`${dash} ${c}`}
                strokeDashoffset={-offset}
              />
            );
            offset += frac * c;
            return el;
          })}
        </svg>
      </div>

      <div className="space-y-2 text-xs">
        {sources.map((s) => (
          <div key={s.label} className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">{s.percent}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HorizontalCategoryBars({ items = [] }) {
  const maxUnits = Math.max(1, ...items.map((i) => i.units));
  return (
    <div className="space-y-4">
      <div className="space-y-3 pt-2">
        {items.map((item) => (
          <div key={item.name} className="flex items-center gap-3">
            <span className="w-24 text-xs text-slate-500 text-right truncate">{item.name}</span>
            <div className="flex-1 h-7 rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-md bg-blue-500 transition-all"
                style={{ width: `${Math.max(4, (item.units / maxUnits) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5 text-xs">
        {items.map((item) => (
          <div key={item.name} className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-300">{item.name}</span>
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
              {item.units.toLocaleString()} <span className="font-normal text-slate-400">({item.percent}%)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
