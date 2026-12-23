import React, { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Loader2,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const PAGE_SIZE = 10;

export function InventoryPage() {
  const { t, formatMoney } = useApp();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [page, setPage] = useState(1);

  // Inline quantity edit state
  const [editingRowId, setEditingRowId] = useState(null);
  const [editingQty, setEditingQty] = useState('');
  const [busyRowId, setBusyRowId] = useState(null);

  // Debounce search input cleanly so we don't spam the backend on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 260);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: async () => (await apiClient.get('/warehouses', { params: { limit: 100 } })).data.data,
    staleTime: 60_000,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => (await apiClient.get('/branches', { params: { limit: 100 } })).data.data,
    staleTime: 60_000,
  });

  // Server-side lazy loading: fetch strictly 10 records per page (Redis/LRU cached on backend)
  const { data: inventoryRes, isLoading, isFetching, error } = useQuery({
    queryKey: ['inventory', page, PAGE_SIZE, search, warehouseId, branchId, stockStatus],
    queryFn: async () => {
      const res = await apiClient.get('/inventory', {
        params: {
          page,
          limit: PAGE_SIZE,
          search: search || undefined,
          warehouseId: warehouseId || undefined,
          branchId: branchId || undefined,
          stockStatus: stockStatus || undefined,
        },
      });
      return res.data;
    },
    placeholderData: keepPreviousData,
    staleTime: 25_000,
  });

  const rows = inventoryRes?.data || [];
  const meta = inventoryRes?.meta || {};
  const summary = meta.summary || {
    totalRecords: 0,
    totalUnits: 0,
    totalValuation: 0,
    lowStock: 0,
    outOfStock: 0,
  };
  const total = Number(meta.total ?? rows.length);
  const totalPages = Math.max(1, Number(meta.totalPages ?? Math.ceil(total / PAGE_SIZE)));
  const currentPage = Math.min(page, totalPages);
  const startItem = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(total, currentPage * PAGE_SIZE);

  const adjustMutation = useMutation({
    mutationFn: ({ rowId, ...payload }) => {
      setBusyRowId(rowId);
      return apiClient.post('/inventory/adjust', payload);
    },
    onSuccess: () => {
      setErrorMsg('');
      setEditingRowId(null);
      setEditingQty('');
      qc.invalidateQueries({ queryKey: ['inventory'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['public-catalog'] });
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
    onSettled: () => setBusyRowId(null),
  });

  const hasFilters = Boolean(searchInput || warehouseId || branchId || stockStatus);

  function resetFilters() {
    setSearchInput('');
    setSearch('');
    setWarehouseId('');
    setBranchId('');
    setStockStatus('');
    setPage(1);
  }

  function startEdit(row) {
    setEditingRowId(row.id);
    setEditingQty(String(row.quantity));
  }

  function saveInlineQty(row) {
    const parsed = parseInt(editingQty, 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setEditingRowId(null);
      return;
    }
    if (parsed === row.quantity) {
      setEditingRowId(null);
      return;
    }
    adjustMutation.mutate({
      rowId: row.id,
      productId: row.productId,
      warehouseId: row.warehouseId,
      type: 'adjustment',
      quantity: parsed,
      reason: 'Inline stock update',
    });
  }

  const statCards = [
    {
      label: 'Total Units',
      value: Number(summary.totalUnits || 0).toLocaleString(),
      sub: `${summary.totalRecords || 0} stock record(s)`,
      icon: Boxes,
      tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    },
    {
      label: 'Inventory Valuation',
      value: formatMoney(summary.totalValuation || 0),
      sub: 'Based on unit cost price',
      icon: DollarSign,
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Low Stock',
      value: summary.lowStock || 0,
      sub: 'Below threshold alert',
      icon: AlertTriangle,
      tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      label: 'Out of Stock',
      value: summary.outOfStock || 0,
      sub: 'Needs restocking',
      icon: XCircle,
      tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    },
  ];

  const pageNumbers = [];
  const maxBtns = 5;
  let pStart = Math.max(1, currentPage - Math.floor(maxBtns / 2));
  const pEnd = Math.min(totalPages, pStart + maxBtns - 1);
  if (pEnd - pStart + 1 < maxBtns) pStart = Math.max(1, pEnd - maxBtns + 1);
  for (let p = pStart; p <= pEnd; p += 1) pageNumbers.push(p);

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.inventory}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Lazy-loaded 10 records per page with fast cached indexing · Click any Qty to edit directly
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="min-h-[112px] p-5 flex flex-col justify-between">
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
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by product, SKU, warehouse..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={warehouseId}
              onChange={(e) => {
                setWarehouseId(e.target.value);
                setPage(1);
              }}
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
              onChange={(e) => {
                setBranchId(e.target.value);
                setPage(1);
              }}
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
              value={stockStatus}
              onChange={(e) => {
                setStockStatus(e.target.value);
                setPage(1);
              }}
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
              className="w-full md:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition"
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
          {rows.length === 0 ? (
            <EmptyState label={hasFilters ? 'No stock records match your filters.' : t.noData} />
          ) : (
            <>
              <div className={`overflow-x-auto transition-opacity ${isFetching ? 'opacity-70' : 'opacity-100'}`}>
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/90 dark:bg-slate-800/70 text-[11px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                    <tr>
                      <th className="px-4 py-3.5">Product</th>
                      <th className="px-4 py-3.5">Warehouse</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-center">Available</th>
                      <th className="px-4 py-3.5 text-right">Valuation</th>
                      <th className="px-4 py-3.5 text-right">Update Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {rows.map((row) => {
                      const isEditing = editingRowId === row.id;
                      const isRowBusy = busyRowId === row.id && adjustMutation.isPending;
                      const statusMeta =
                        row.quantity <= 0
                          ? { label: 'Out', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60' }
                          : row.isLowStock
                            ? { label: 'Low', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60' }
                            : { label: 'Healthy', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60' };

                      return (
                        <tr
                          key={row.id}
                          className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          {/* Product with thumbnail */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3 min-w-[200px]">
                              {row.productImage ? (
                                <img
                                  src={row.productImage}
                                  alt={row.productName}
                                  loading="lazy"
                                  className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-800"
                                />
                              ) : (
                                <div className="h-10 w-10 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                                  <Package className="h-4 w-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 dark:text-white truncate max-w-[260px]">
                                  {row.productName}
                                </p>
                                <p className="text-[11px] font-mono text-slate-400 truncate">
                                  {row.productSku}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Warehouse */}
                          <td className="px-4 py-3 min-w-[160px]">
                            <p className="text-slate-700 dark:text-slate-200 font-medium text-xs sm:text-sm truncate">
                              {row.warehouseName}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{row.branchName}</p>
                          </td>

                          {/* Status Pill */}
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.cls}`}>
                              {statusMeta.label}
                            </span>
                          </td>

                          {/* Available Count */}
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <span className="inline-flex min-w-[34px] justify-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                              {row.availableQuantity}
                            </span>
                          </td>

                          {/* Valuation */}
                          <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-slate-100">
                            {formatMoney(row.valuationUsd)}
                          </td>

                          {/* Clean Grouped Inline Quick Stock Update */}
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {isEditing ? (
                              <form
                                className="inline-flex items-center gap-1"
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  saveInlineQty(row);
                                }}
                              >
                                <input
                                  type="number"
                                  min="0"
                                  autoFocus
                                  value={editingQty}
                                  onChange={(e) => setEditingQty(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') setEditingRowId(null);
                                  }}
                                  className="h-8 w-16 rounded-lg border border-blue-500 bg-white dark:bg-slate-900 px-2 text-center text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                                />
                                <button
                                  type="submit"
                                  disabled={isRowBusy}
                                  className="h-8 w-8 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center transition"
                                  title="Save quantity"
                                >
                                  {isRowBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingRowId(null)}
                                  className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                                  title="Cancel"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </form>
                            ) : (
                              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 p-0.5 shadow-2xs">
                                <button
                                  type="button"
                                  disabled={row.availableQuantity <= 0 || isRowBusy}
                                  onClick={() =>
                                    adjustMutation.mutate({
                                      rowId: row.id,
                                      productId: row.productId,
                                      warehouseId: row.warehouseId,
                                      type: 'stock_out',
                                      quantity: 1,
                                      reason: 'Quick -1 adjustment',
                                    })
                                  }
                                  className="h-7 w-7 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 disabled:opacity-35 flex items-center justify-center transition"
                                  title="Decrease by 1"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => startEdit(row)}
                                  title="Click to edit exact quantity"
                                  className="h-7 min-w-[40px] px-2 text-xs font-bold tabular-nums text-slate-900 dark:text-white hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/40 dark:hover:text-blue-300 rounded-lg transition"
                                >
                                  {isRowBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin mx-auto" /> : row.quantity}
                                </button>

                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    adjustMutation.mutate({
                                      rowId: row.id,
                                      productId: row.productId,
                                      warehouseId: row.warehouseId,
                                      type: 'stock_in',
                                      quantity: 1,
                                      reason: 'Quick +1 restock',
                                    })
                                  }
                                  className="h-7 w-7 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400 disabled:opacity-35 flex items-center justify-center transition"
                                  title="Increase by 1"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() =>
                                    adjustMutation.mutate({
                                      rowId: row.id,
                                      productId: row.productId,
                                      warehouseId: row.warehouseId,
                                      type: 'stock_in',
                                      quantity: 5,
                                      reason: 'Quick +5 restock',
                                    })
                                  }
                                  className="h-7 px-2 ml-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 transition"
                                  title="Restock +5"
                                >
                                  +5
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Clean Centered Single-Line Pagination Footer (only when > 10 records) */}
              {total > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-center gap-4 px-4 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    Showing <span className="font-semibold text-slate-900 dark:text-white">{startItem}–{endItem}</span> of{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">{total}</span> records
                  </p>

                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || isFetching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Previous
                    </button>

                    {pageNumbers.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPage(n)}
                        className={`h-8 min-w-[32px] px-2 rounded-lg text-xs font-bold tabular-nums transition ${
                          n === currentPage
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {n}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={currentPage >= totalPages || isFetching}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
