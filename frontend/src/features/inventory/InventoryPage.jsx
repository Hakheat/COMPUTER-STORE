import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  DollarSign,
  AlertTriangle,
  XCircle,
  Search,
  RotateCcw,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

export function InventoryPage() {
  const { t, formatMoney } = useApp();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [stockFilter, setStockFilter] = useState('');

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await apiClient.get('/warehouses', { params: { limit: 100 } })).data.data,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => (await apiClient.get('/branches', { params: { limit: 100 } })).data.data,
  });

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['inventory', warehouseId, branchId],
    queryFn: async () =>
      (
        await apiClient.get('/inventory', {
          params: {
            warehouseId: warehouseId || undefined,
            branchId: branchId || undefined,
            limit: 200,
          },
        })
      ).data.data,
  });

  const adjustMutation = useMutation({
    mutationFn: (payload) => apiClient.post('/inventory/adjust', payload),
    onSuccess: () => {
      setErrorMsg('');
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const hay = `${r.productName} ${r.productSku} ${r.warehouseName} ${r.branchName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (stockFilter === 'in_stock' && (r.quantity <= 0 || r.isLowStock)) return false;
      if (stockFilter === 'low_stock' && (r.quantity <= 0 || !r.isLowStock)) return false;
      if (stockFilter === 'out_of_stock' && r.quantity > 0) return false;
      return true;
    });
  }, [rows, search, stockFilter]);

  const stats = useMemo(() => {
    const totalUnits = rows.reduce((s, r) => s + Number(r.quantity || 0), 0);
    const totalValuation = rows.reduce((s, r) => s + Number(r.valuationUsd || 0), 0);
    const lowStock = rows.filter((r) => r.quantity > 0 && r.isLowStock).length;
    const outOfStock = rows.filter((r) => r.quantity <= 0).length;
    return { totalUnits, totalValuation, lowStock, outOfStock };
  }, [rows]);

  const hasFilters = Boolean(search || warehouseId || branchId || stockFilter);

  function resetFilters() {
    setSearch('');
    setWarehouseId('');
    setBranchId('');
    setStockFilter('');
  }

  const statCards = [
    { label: 'Total Units', value: stats.totalUnits.toLocaleString(), sub: `${rows.length} stock record(s)`, icon: Boxes, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Inventory Valuation', value: formatMoney(stats.totalValuation), sub: 'Based on unit cost price', icon: DollarSign, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'Low Stock', value: stats.lowStock, sub: 'Below threshold alert', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Out of Stock', value: stats.outOfStock, sub: 'Needs restocking', icon: XCircle, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.inventory}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Monitor branch &amp; warehouse stock levels, valuation, and quick adjustments
        </p>
      </div>

      {/* 4 Crisp 3D KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="min-h-[118px] p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</p>
                <span className={`h-8 w-8 rounded-xl flex items-center justify-center ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{card.value}</p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{card.sub}</p>
            </Card>
          );
        })}
      </div>

      {/* Search & Filter Card */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product, SKU, warehouse..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Stock</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              title="Reset filters"
              className="w-full md:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {errorMsg && <ErrorState message={errorMsg} />}
      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}

      {/* Inventory Table Card */}
      {!isLoading && !error && (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState label={hasFilters ? 'No stock records match your filters.' : t.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Warehouse</th>
                    <th className="px-4 py-3.5">Qty</th>
                    <th className="px-4 py-3.5">Available</th>
                    <th className="px-4 py-3.5">Valuation</th>
                    <th className="px-4 py-3.5 text-right">Quick Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{row.productName}</p>
                        <p className="text-xs font-mono text-slate-400">{row.productSku}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                        <p>{row.warehouseName}</p>
                        <p className="text-xs text-slate-400">{row.branchName}</p>
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium">{row.quantity}</td>
                      <td className="px-4 py-3">
                        <Badge tone={row.quantity <= 0 ? 'red' : row.isLowStock ? 'amber' : 'green'}>
                          {row.availableQuantity}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold tabular-nums">{formatMoney(row.valuationUsd)}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <Button
                          variant="outline"
                          disabled={row.availableQuantity <= 0 || adjustMutation.isPending}
                          onClick={() =>
                            adjustMutation.mutate({
                              productId: row.productId,
                              warehouseId: row.warehouseId,
                              type: 'stock_out',
                              quantity: 1,
                              reason: 'Manual adjustment',
                            })
                          }
                        >
                          -1
                        </Button>
                        <Button
                          variant="outline"
                          disabled={adjustMutation.isPending}
                          onClick={() =>
                            adjustMutation.mutate({
                              productId: row.productId,
                              warehouseId: row.warehouseId,
                              type: 'stock_in',
                              quantity: 5,
                              reason: 'Manual restock',
                            })
                          }
                        >
                          +5
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
