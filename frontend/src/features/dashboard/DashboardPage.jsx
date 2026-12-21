import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Users,
  Eye,
  Clock,
  TrendingUp,
  BarChart2,
  ChevronDown,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { ErrorState } from '../../components/ui/index.jsx';
import { PerformanceChart } from './components/PerformanceChart.jsx';

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="skeleton h-3.5 w-24 rounded" />
              <div className="skeleton h-8 w-8 rounded-xl" />
            </div>
            <div className="skeleton h-9 w-28 rounded-lg" />
            <div className="skeleton h-3 w-36 rounded" />
          </div>
        ))}
      </div>

      <div className="card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="skeleton h-5 w-44 rounded" />
            <div className="skeleton h-3 w-64 rounded" />
          </div>
          <div className="flex gap-2">
            <div className="skeleton h-8 w-24 rounded-lg" />
            <div className="skeleton h-8 w-56 rounded-xl" />
          </div>
        </div>
        <div className="skeleton h-[320px] w-full rounded-xl" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { formatMoney } = useApp();
  const [branchId, setBranchId] = useState('');
  const [range, setRange] = useState('all');
  const [metric, setMetric] = useState('revenue');
  const [chartType, setChartType] = useState('line');

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard', branchId, range],
    queryFn: async () =>
      (await apiClient.get('/dashboard', { params: { branchId: branchId || undefined, range } })).data.data,
  });

  if (isLoading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={getApiErrorMessage(error)} />;

  const k = data.kpis;
  const metricTabs = [
    { id: 'revenue', label: 'Revenue' },
    { id: 'orders', label: 'Orders' },
    { id: 'customers', label: 'Customers' },
    { id: 'inventory', label: 'Stock' },
  ];

  const formatMetricValue = (val) => {
    if (metric === 'revenue') return formatMoney(val);
    return Number(val || 0).toLocaleString();
  };

  return (
    <div className="space-y-6">
      {/* 4 Soft Rounded KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Branches + Dropdown */}
        <div className="animate-fade-in-up stagger-1 card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Connected Branches</span>
            <span className="h-8 w-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center">
              <Building2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{k.branchCount}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {k.totalProducts} managed product(s)
            </span>
            <div className="relative">
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="appearance-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-2.5 pr-6 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
              >
                <option value="">All Branches</option>
                {(data.branches || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
              <ChevronDown className="h-3 w-3 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>

        {/* Card 2: Customers */}
        <div className="animate-fade-in-up stagger-1 card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Customers</span>
            <span className="h-8 w-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-500 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {k.totalCustomers.toLocaleString()}
          </p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            +{k.totalCustomers} active in selected range
          </p>
        </div>

        {/* Card 3: Total Revenue */}
        <div className="animate-fade-in-up stagger-1 card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Revenue</span>
            <span className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-500 flex items-center justify-center">
              <Eye className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatMoney(k.totalRevenueUsd)}
          </p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Avg {formatMoney(k.avgRevenuePerDayUsd)} / day
          </p>
        </div>

        {/* Card 4: Total Orders */}
        <div className="animate-fade-in-up stagger-1 card-3d rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Orders</span>
            <span className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {k.totalOrders.toLocaleString()} <span className="text-lg font-semibold text-slate-500">orders</span>
          </p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {k.deliveredOrders} delivered · {k.openRepairs} repairs
          </p>
        </div>
      </div>

      {/* Main Performance Timeline Card */}
      <div className="animate-fade-in-up stagger-3 card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Store Performance</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Interactive YouTube Studio style metric timeline
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Range Selector */}
            <div className="relative">
              <select
                value={range}
                onChange={(e) => setRange(e.target.value)}
                className="appearance-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-7 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                <option value="all">All Time</option>
                <option value="30d">Last 30 Days</option>
                <option value="7d">Last 7 Days</option>
              </select>
              <ChevronDown className="h-3.5 w-3.5 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>

            {/* Metric Pill Tabs */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {metricTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setMetric(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    metric === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Chart Type Toggle */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                onClick={() => setChartType('line')}
                className={`rounded-lg p-1.5 transition ${
                  chartType === 'line'
                    ? 'bg-white dark:bg-slate-900 text-rose-500 shadow-sm'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                aria-label="Line chart"
              >
                <TrendingUp className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setChartType('bar')}
                className={`rounded-lg p-1.5 transition ${
                  chartType === 'bar'
                    ? 'bg-white dark:bg-slate-900 text-rose-500 shadow-sm'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                aria-label="Bar chart"
              >
                <BarChart2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <PerformanceChart
          data={data.timeline}
          metric={metric}
          chartType={chartType}
          formatValue={formatMetricValue}
        />
      </div>
    </div>
  );
}
