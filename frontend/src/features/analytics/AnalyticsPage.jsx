import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Eye,
  Clock,
  Users,
  Timer,
  Percent,
  Activity,
  Compass,
  Layers,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { ErrorState } from '../../components/ui/index.jsx';
import { PerformanceChart } from '../dashboard/components/PerformanceChart.jsx';
import {
  DailyBreakdownChart,
  HorizontalCategoryBars,
  SourcesDonutChart,
} from './components/AnalyticsCharts.jsx';

function AnalyticsSkeleton() {
  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="skeleton h-8 w-36 rounded-lg" />
        <div className="flex gap-2">
          <div className="skeleton h-8 w-32 rounded-lg" />
          <div className="skeleton h-8 w-28 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="skeleton h-3 w-16 rounded" />
              <div className="skeleton h-7 w-7 rounded-lg" />
            </div>
            <div className="skeleton h-6 w-20 rounded-md" />
            <div className="skeleton h-2.5 w-24 rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {[1, 2].map((i) => (
          <div key={i} className="card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="space-y-1.5">
              <div className="skeleton h-4 w-44 rounded" />
              <div className="skeleton h-3 w-56 rounded" />
            </div>
            <div className="skeleton h-60 w-full rounded-xl" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="skeleton h-7 w-7 rounded-lg" />
              <div className="space-y-1">
                <div className="skeleton h-3.5 w-28 rounded" />
                <div className="skeleton h-2.5 w-36 rounded" />
              </div>
            </div>
            <div className="skeleton h-44 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  const { formatMoney } = useApp();
  const [branchId, setBranchId] = useState('');
  const [days, setDays] = useState('365');
  const [trendMetric, setTrendMetric] = useState('revenue');

  const { data, isLoading, error } = useQuery({
    queryKey: ['analytics', branchId, days],
    queryFn: async () =>
      (await apiClient.get('/reports/analytics', { params: { branchId: branchId || undefined, days } })).data.data,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });

  if (isLoading) return <AnalyticsSkeleton />;
  if (error) return <ErrorState message={getApiErrorMessage(error)} />;

  const k = data.kpis;
  const topProductMax = Math.max(1, ...(data.topProducts || []).map((p) => p.valueUsd));

  const statCards = [
    { label: 'Revenue', value: formatMoney(k.revenueUsd), sub: `Avg ${formatMoney(k.avgRevenuePerDayUsd)} / day`, icon: Eye, tone: 'bg-rose-50 text-rose-500 dark:bg-rose-950/60' },
    { label: 'Orders', value: k.orders.toLocaleString(), sub: `${k.deliveredOrders} delivered`, icon: Clock, tone: 'bg-blue-50 text-blue-500 dark:bg-blue-950/60' },
    { label: 'Net Customers', value: `+${k.customers}`, sub: `${k.customers} total customers`, icon: Users, tone: 'bg-violet-50 text-violet-500 dark:bg-violet-950/60' },
    {
      label: 'Website Views (Today)',
      value: Number(k.websiteViewsToday || 0).toLocaleString(),
      sub: `${Number(k.uniqueVisitorsToday || 0).toLocaleString()} unique visitors`,
      icon: Globe,
      tone: 'bg-amber-50 text-amber-500 dark:bg-amber-950/60',
      live: true,
    },
    { label: 'Profit Margin', value: `${k.profitMarginPct}%`, sub: `Est. ${formatMoney(k.estimatedProfitUsd)}`, icon: Percent, tone: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60' },
    { label: 'Stock Health', value: `${k.stockHealthPct}%`, sub: `${k.totalUnits.toLocaleString()} total units`, icon: Activity, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60' },
  ];

  return (
    <div className="space-y-5">
      {/* Header matching screenshot */}
      <div className="animate-fade-in-up flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="appearance-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-3 pr-7 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="">All Branches ({data.branches?.length || 0})</option>
              {(data.branches || []).map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <ChevronDown className="h-3.5 w-3.5 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>

          <div className="relative">
            <select
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="appearance-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-3 pr-7 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="365">Last 365 days</option>
            </select>
            <ChevronDown className="h-3.5 w-3.5 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </div>

      {/* 6 KPI Cards Row */}
      <div className="animate-fade-in-up stagger-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5 min-w-0">
                  <span className="truncate">{card.label}</span>
                  {card.live && (
                    <span className="relative flex h-2 w-2 shrink-0" title="Auto-updating live">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                  )}
                </span>
                <span className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${card.tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2.5 text-xl font-bold text-slate-900 dark:text-white tabular-nums">{card.value}</p>
              <p className="mt-1 text-[11px] text-slate-400 truncate">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Middle 2-Column Charts Row */}
      <div className="animate-fade-in-up stagger-2 grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Revenue &amp; Orders Trend</h2>
              <p className="text-[11px] text-slate-400">Daily timeline from Store Analytics</p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
              <button
                onClick={() => setTrendMetric('revenue')}
                className={`px-2.5 py-1 rounded-md font-medium ${trendMetric === 'revenue' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
              >
                Revenue
              </button>
              <button
                onClick={() => setTrendMetric('orders')}
                className={`px-2.5 py-1 rounded-md font-medium ${trendMetric === 'orders' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
              >
                Orders
              </button>
              <button
                onClick={() => setTrendMetric('viewers')}
                className={`px-2.5 py-1 rounded-md font-medium ${trendMetric === 'viewers' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
              >
                Viewers
              </button>
            </div>
          </div>
          <PerformanceChart
            data={data.trend}
            metric={trendMetric}
            chartType="line"
            formatValue={(v) =>
              trendMetric === 'revenue'
                ? formatMoney(v)
                : trendMetric === 'viewers'
                ? `${Number(v || 0).toLocaleString()} views`
                : Number(v || 0).toLocaleString()
            }
          />
        </div>

        <div className="card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Daily Operations Breakdown</h2>
            <p className="text-[11px] text-slate-400">Orders, payments, and repair tickets per day</p>
          </div>
          <DailyBreakdownChart data={data.breakdown} />
        </div>
      </div>

      {/* Bottom 3-Column Insights Row */}
      <div className="animate-fade-in-up stagger-3 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start gap-2.5 mb-2">
            <span className="h-7 w-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center">
              <Compass className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Sales Sources</h2>
              <p className="text-[11px] text-slate-400">Live channel &amp; payment mix</p>
            </div>
          </div>
          <SourcesDonutChart sources={data.sources} />
        </div>

        <div className="card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start gap-2.5 mb-2">
            <span className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-500 flex items-center justify-center">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Category Stock</h2>
              <p className="text-[11px] text-slate-400">Where inventory units are distributed</p>
            </div>
          </div>
          <HorizontalCategoryBars items={data.categoryStats} />
        </div>

        <div className="card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-start gap-2.5 mb-4">
            <span className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <Globe className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Top Products</h2>
              <p className="text-[11px] text-slate-400">Inventory value ranking</p>
            </div>
          </div>
          <div className="space-y-5 pt-1">
            {(data.topProducts || []).map((p, idx) => {
              const barGradients = [
                'from-emerald-500 to-teal-400',
                'from-blue-600 to-cyan-400',
                'from-violet-600 to-fuchsia-400',
                'from-amber-500 to-orange-400',
                'from-rose-500 to-pink-400',
                'from-sky-500 to-indigo-400',
              ];
              const grad = barGradients[idx % barGradients.length];
              return (
                <div key={p.id} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate pr-2">{p.name}</span>
                    <span className="text-slate-500 tabular-nums shrink-0">
                      <strong className="text-slate-900 dark:text-white">{formatMoney(p.valueUsd)}</strong> · {p.units} units
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${grad} transition-all duration-500`}
                      style={{ width: `${Math.max(4, (p.valueUsd / topProductMax) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
