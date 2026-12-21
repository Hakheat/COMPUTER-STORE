import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Trash2,
  Search,
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

export function ProductsPage() {
  const { t, lang, formatMoney } = useApp();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [status, setStatus] = useState('');

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiClient.get('/categories', { params: { limit: 100 } })).data.data,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: async () => (await apiClient.get('/brands', { params: { limit: 100 } })).data.data,
  });

  const { data: products = [], isLoading, error } = useQuery({
    queryKey: ['products', search, categoryId, brandId, status],
    queryFn: async () =>
      (
        await apiClient.get('/products', {
          params: {
            search: search || undefined,
            categoryId: categoryId || undefined,
            brandId: brandId || undefined,
            status: status || undefined,
            limit: 100,
          },
        })
      ).data.data,
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => apiClient.delete(`/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  const stats = useMemo(() => {
    const total = products.length;
    const active = products.filter((p) => p.status === 'active').length;
    const lowStock = products.filter((p) => p.availableStock > 0 && p.availableStock <= (p.lowStockThreshold ?? 5)).length;
    const outOfStock = products.filter((p) => p.availableStock <= 0).length;
    return { total, active, lowStock, outOfStock };
  }, [products]);

  const hasFilters = Boolean(search || categoryId || brandId || status);

  function resetFilters() {
    setSearch('');
    setCategoryId('');
    setBrandId('');
    setStatus('');
  }

  const statCards = [
    { label: 'Total Products', value: stats.total, sub: 'Managed catalog items', icon: Package, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Active Products', value: stats.active, sub: 'Visible on store & POS', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: 'Low Stock', value: stats.lowStock, sub: 'Below threshold alert', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: 'Out of Stock', value: stats.outOfStock, sub: 'Needs immediate restock', icon: XCircle, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.products}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage electronics catalog, pricing, variants, warranty, and stock status
          </p>
        </div>
        <Link to="/admin/products/new">
          <Button className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            {t.addProduct}
          </Button>
        </Link>
      </div>

      {/* 3D KPI Summary Cards */}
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
              placeholder="Search by SKU, name (EN/KM), or barcode..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{lang === 'km' && c.nameKm ? c.nameKm : c.name}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              title="Reset filters"
              className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}

      {/* Products Table Card */}
      {!isLoading && !error && (
        <Card className="overflow-hidden">
          {products.length === 0 ? (
            <EmptyState label={hasFilters ? 'No products match your search or filters.' : t.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Brand</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Stock</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {p.images?.[0] ? (
                            <img src={p.images[0]} alt={p.name} className="h-9 w-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                          ) : (
                            <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {lang === 'km' && p.nameKm ? p.nameKm : p.name}
                            </p>
                            <p className="text-xs text-slate-400 truncate">{p.warrantyMonths}m warranty · {p.condition}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{p.categoryName || '—'}</td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{p.brandName || '—'}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {formatMoney(p.effectivePrice)}
                        {p.discountPrice && p.discountPrice < p.sellingPrice && (
                          <span className="ml-1.5 text-xs font-normal line-through text-slate-400">
                            {formatMoney(p.sellingPrice)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={p.availableStock <= 0 ? 'red' : p.availableStock <= (p.lowStockThreshold ?? 5) ? 'amber' : 'green'}>
                          {p.availableStock}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={p.status === 'active' ? 'green' : 'slate'}>{p.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => deleteMutation.mutate(p.id)}
                          className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg p-1.5 transition"
                          aria-label="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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
