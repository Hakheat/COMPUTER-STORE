import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DollarSign,
  TrendingUp,
  Boxes,
  Wallet,
  FileSpreadsheet,
  FileText,
  ShoppingBag,
  Building2,
  Wrench,
  CreditCard,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Card, ErrorState } from '../../components/ui/index.jsx';

const TABS = [
  { id: 'all', label: 'All Reports' },
  { id: 'sales', label: 'Sales & Orders' },
  { id: 'payments', label: 'Payments' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'branches', label: 'Branches' },
];

const METHOD_LABELS = {
  khqr_bakong: 'KHQR / Bakong',
  cash_at_store: 'Cash at Store',
  cod: 'Cash on Delivery',
  payment_gateway: 'Payment Gateway',
};

function exportExcelCsv(data) {
  const rows = [
    ['ElectroERP Business Report', new Date(data.generatedAt || Date.now()).toLocaleString()],
    [],
    ['SUMMARY KPI', 'VALUE'],
    ['Total Revenue (USD)', data.sales.revenueUsd],
    ['Estimated COGS (USD)', data.sales.estimatedCogsUsd],
    ['Estimated Profit (USD)', data.sales.estimatedProfitUsd],
    ['Profit Margin (%)', data.sales.profitMarginPct],
    ['Total Orders', data.sales.orderCount],
    ['Website Orders', data.sales.ecommerceOrders],
    ['POS Orders', data.sales.posOrders],
    ['Telegram Bot Orders', data.sales.telegramOrders],
    ['Verified Payments (USD)', data.payments.totalVerifiedUsd],
    ['Inventory Valuation (USD)', data.inventory.valuationUsd],
    ['Total SKUs', data.inventory.skuCount],
    ['Total Units', data.inventory.totalUnits],
    ['Warranties', data.afterSales.warrantiesCount],
    ['Repairs', data.afterSales.repairsCount],
    [],
    ['RECENT ORDERS', 'Channel', 'Total USD', 'Payment Status', 'Order Status'],
    ...(data.recentOrders || []).map((o) => [o.orderNumber, o.channel, o.totalUsd, o.paymentStatus, o.status]),
    [],
    ['INVENTORY DETAILS', 'SKU', 'Qty', 'Cost USD', 'Selling USD', 'Valuation USD'],
    ...(data.inventoryDetails || []).map((i) => [i.name, i.sku, i.qty, i.costPrice, i.sellingPrice, i.valuationUsd]),
    [],
    ['BRANCH BREAKDOWN', 'Code', 'Orders', 'Revenue USD', 'Stock Units', 'Stock Value USD'],
    ...(data.branchBreakdown || []).map((b) => [b.name, b.code, b.orders, b.revenueUsd, b.stockUnits, b.stockValueUsd]),
  ];

  const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `electro-erp-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function ReportsSkeleton() {
  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex justify-between">
        <div className="skeleton h-8 w-44 rounded-lg" />
        <div className="flex gap-2">
          <div className="skeleton h-9 w-28 rounded-xl" />
          <div className="skeleton h-9 w-28 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card-3d-static rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="skeleton h-3.5 w-24 rounded" />
            <div className="skeleton h-7 w-28 rounded-md" />
            <div className="skeleton h-3 w-32 rounded" />
          </div>
        ))}
      </div>
      <div className="skeleton h-64 w-full rounded-2xl" />
    </div>
  );
}

export function ReportsPage() {
  const { t, formatMoney } = useApp();
  const [tab, setTab] = useState('all');

  const { data, isLoading, error } = useQuery({
    queryKey: ['reports-summary'],
    queryFn: async () => (await apiClient.get('/reports/summary')).data.data,
  });

  if (isLoading) return <ReportsSkeleton />;
  if (error) return <ErrorState message={getApiErrorMessage(error)} />;

  const kpiCards = [
    { label: 'Total Revenue', value: formatMoney(data.sales.revenueUsd), sub: `${data.sales.orderCount} active order(s)`, icon: DollarSign, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Estimated Profit', value: formatMoney(data.sales.estimatedProfitUsd), sub: `Margin ${data.sales.profitMarginPct}%`, icon: TrendingUp, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'Inventory Valuation', value: formatMoney(data.inventory.valuationUsd), sub: `${data.inventory.skuCount} SKUs · ${data.inventory.totalUnits} units`, icon: Boxes, tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400' },
    { label: 'Verified Payments', value: formatMoney(data.payments.totalVerifiedUsd), sub: `${data.payments.pendingCount} pending · ${data.payments.refundedCount} refunded`, icon: Wallet, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
  ];

  const show = (section) => tab === 'all' || tab === section;

  return (
    <div className="w-full space-y-5 animate-fade-in-up">
      {/* Header + Export Excel / PDF */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.reports}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Comprehensive business reports across sales, payments, inventory, branches &amp; after-sales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => exportExcelCsv(data)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-semibold transition shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-semibold transition shadow-sm"
          >
            <FileText className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* 4 Crisp 3D KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="min-h-[118px] p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</p>
                <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${c.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{c.value}</p>
              <p className="mt-1 text-xs text-slate-400">{c.sub}</p>
            </Card>
          );
        })}
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 print:hidden">
        {TABS.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              tab === item.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Sales & Channel Summary */}
      {show('sales') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4 p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <ShoppingBag className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Orders by Channel</h2>
            </div>
            {[
              { label: 'Website (E-Commerce)', value: data.sales.ecommerceOrders, tone: 'blue' },
              { label: 'POS Store', value: data.sales.posOrders, tone: 'green' },
              { label: 'Telegram Bot', value: data.sales.telegramOrders, tone: 'blue' },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between text-sm py-1.5">
                <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                <Badge tone={row.tone}>{row.value} orders</Badge>
              </div>
            ))}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 text-slate-500"><Wrench className="h-3.5 w-3.5" />After-Sales</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {data.afterSales.warrantiesCount} warranties · {data.afterSales.repairsCount} repairs
              </span>
            </div>
          </Card>

          <Card className="lg:col-span-8 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Orders Report</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(data.recentOrders || []).map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">{o.orderNumber}</td>
                      <td className="px-4 py-2.5 uppercase text-xs text-slate-500">{o.channel}</td>
                      <td className="px-4 py-2.5 font-semibold tabular-nums">{formatMoney(o.totalUsd)}</td>
                      <td className="px-4 py-2.5"><Badge tone={o.paymentStatus === 'verified' ? 'green' : 'amber'}>{o.paymentStatus}</Badge></td>
                      <td className="px-4 py-2.5"><Badge tone={o.status === 'delivered' ? 'green' : 'blue'}>{o.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Payments Breakdown */}
      {show('payments') && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Payments Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Transactions</th>
                  <th className="px-4 py-3">Pending</th>
                  <th className="px-4 py-3 text-right">Verified Volume</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data.paymentBreakdown || []).map((p) => (
                  <tr key={p.method}>
                    <td className="px-4 py-2.5 font-medium">{METHOD_LABELS[p.method] || p.method}</td>
                    <td className="px-4 py-2.5 tabular-nums">{p.count}</td>
                    <td className="px-4 py-2.5 tabular-nums text-amber-600">{p.pendingCount}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatMoney(p.verifiedUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Inventory Valuation Table */}
      {show('inventory') && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-violet-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Inventory Valuation Report</h2>
            </div>
            <span className="text-xs text-slate-400">
              {data.inventory.lowStockCount} low stock · {data.inventory.outOfStockCount} out of stock
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Cost Price</th>
                  <th className="px-4 py-3">Selling Price</th>
                  <th className="px-4 py-3 text-right">Valuation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data.inventoryDetails || []).map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 font-medium">{item.name}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{item.sku}</td>
                    <td className="px-4 py-2.5 tabular-nums">{item.qty}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatMoney(item.costPrice)}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatMoney(item.sellingPrice)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatMoney(item.valuationUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Branch Performance Table */}
      {show('branches') && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Branch Performance Report</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Stock Units</th>
                  <th className="px-4 py-3">Stock Value</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data.branchBreakdown || []).map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-2.5 font-semibold">{b.name}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{b.code}</td>
                    <td className="px-4 py-2.5 tabular-nums">{b.orders}</td>
                    <td className="px-4 py-2.5 tabular-nums">{b.stockUnits}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatMoney(b.stockValueUsd)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatMoney(b.revenueUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
