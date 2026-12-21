import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, CheckCircle2, Plus, Edit3, Trash2, Search, RotateCcw, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const EMPTY_FORM = { name: '', slug: '', country: '', seriesText: '', status: 'active' };

export function BrandsPage() {
  const { t } = useApp();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showSeriesModal, setShowSeriesModal] = useState(false);
  const [seriesForm, setSeriesForm] = useState({ brandId: '', name: '' });
  const [editing, setEditing] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  const { data: brands = [], isLoading, error } = useQuery({
    queryKey: ['brands'],
    queryFn: async () => (await apiClient.get('/brands', { params: { limit: 200 } })).data.data,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['brands'] });
    qc.invalidateQueries({ queryKey: ['public-brands'] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editing?.id ? apiClient.patch(`/brands/${editing.id}`, payload) : apiClient.post('/brands', payload),
    onSuccess: () => {
      invalidate();
      setShowModal(false);
      setEditing(null);
      setErrorMsg('');
      setForm(EMPTY_FORM);
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => apiClient.delete(`/brands/${id}`),
    onSuccess: () => invalidate(),
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const seriesMutation = useMutation({
    mutationFn: ({ brandId, series }) => apiClient.patch(`/brands/${brandId}`, { series }),
    onSuccess: () => {
      invalidate();
      setShowSeriesModal(false);
      setSeriesForm({ brandId: '', name: '' });
      setErrorMsg('');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  function openCreateSeries() {
    setErrorMsg('');
    setSeriesForm({ brandId: brands[0]?.id || '', name: '' });
    setShowSeriesModal(true);
  }

  function handleSaveSeries(e) {
    e.preventDefault();
    const brandObj = brands.find((b) => b.id === seriesForm.brandId);
    if (!brandObj) {
      setErrorMsg('Please select a brand.');
      return;
    }
    const incoming = seriesForm.name
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) {
      setErrorMsg('Please enter a series / sub-category name.');
      return;
    }
    const existing = Array.isArray(brandObj.series) ? brandObj.series : [];
    const merged = [...existing];
    incoming.forEach((item) => {
      if (!merged.some((m) => m.toLowerCase() === item.toLowerCase())) {
        merged.push(item);
      }
    });
    seriesMutation.mutate({ brandId: brandObj.id, series: merged });
  }

  function handleRemoveSeries(brandObj, seriesToRemove) {
    const next = (Array.isArray(brandObj.series) ? brandObj.series : []).filter(
      (s) => s !== seriesToRemove
    );
    seriesMutation.mutate({ brandId: brandObj.id, series: next });
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setShowModal(true);
  }

  function openEdit(b) {
    setEditing(b);
    setForm({
      name: b.name || '',
      slug: b.slug || '',
      country: b.country || '',
      seriesText: Array.isArray(b.series) ? b.series.join(', ') : '',
      status: b.status || 'active',
    });
    setErrorMsg('');
    setShowModal(true);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const series = form.seriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    saveMutation.mutate({
      name: form.name,
      slug: form.slug,
      country: form.country,
      series,
      status: form.status,
    });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return brands;
    return brands.filter((b) =>
      `${b.name} ${b.slug || ''} ${b.country || ''} ${(b.series || []).join(' ')}`.toLowerCase().includes(q)
    );
  }, [brands, search]);

  const statCards = [
    { label: 'Total Brands', value: brands.length, sub: 'Registered manufacturers', icon: Bookmark, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Active Brands', value: brands.filter((b) => b.status === 'active').length, sub: 'Visible on storefront brand bar', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.brands || 'Brands'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage product brands &amp; sub-series shown on the storefront brand filter bar
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={openCreateSeries} disabled={brands.length === 0}>
            <Plus className="h-4 w-4" />
            Add Sub-Category / Series
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Brand
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {statCards.map((c) => {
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

      {showModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-md" onClick={() => setShowModal(false)} />
            <Card className="relative z-10 w-full max-w-lg p-6 shadow-2xl animate-fade-in-up">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editing ? 'Edit Brand' : 'New Brand'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {errorMsg && <div className="mb-3"><ErrorState message={errorMsg} /></div>}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Brand Name *</label>
                    <input required placeholder="e.g. ASUS" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Slug (optional)</label>
                    <input placeholder="auto-generated if empty" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Series / Sub-brands (comma-separated)
                  </label>
                  <input
                    placeholder="e.g. Vivobook, ZenBook, ROG GAMING, TUF GAMING"
                    value={form.seriesText}
                    onChange={(e) => setForm({ ...form, seriesText: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Country</label>
                    <input placeholder="e.g. Taiwan" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setShowModal(false)}>{t.cancel}</Button>
                  <Button type="submit" disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? 'Saving...' : t.save}
                  </Button>
                </div>
              </form>
            </Card>
          </div>,
          document.body
        )}

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brands by name, series, or country..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
          <button
            type="button"
            onClick={() => setSearch('')}
            disabled={!search}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </Card>

      {showSeriesModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-md" onClick={() => setShowSeriesModal(false)} />
            <Card className="relative z-10 w-full max-w-md p-6 shadow-2xl animate-fade-in-up">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Create Brand Sub-Category / Series
                </h2>
                <button
                  type="button"
                  onClick={() => setShowSeriesModal(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {errorMsg && <div className="mb-3"><ErrorState message={errorMsg} /></div>}
              <form onSubmit={handleSaveSeries} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Brand Name *
                  </label>
                  <select
                    required
                    value={seriesForm.brandId}
                    onChange={(e) => setSeriesForm((p) => ({ ...p, brandId: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Sub-Category / Series Name *
                  </label>
                  <input
                    required
                    placeholder="e.g. Vivobook (or Vivobook, ZenBook)"
                    value={seriesForm.name}
                    onChange={(e) => setSeriesForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <Button type="button" variant="outline" onClick={() => setShowSeriesModal(false)}>
                    {t.cancel}
                  </Button>
                  <Button type="submit" disabled={seriesMutation.isPending}>
                    {seriesMutation.isPending ? 'Saving...' : t.save}
                  </Button>
                </div>
              </form>
            </Card>
          </div>,
          document.body
        )}

      {errorMsg && !showModal && !showSeriesModal && <ErrorState message={errorMsg} />}
      {isLoading && <LoadingState label={t.loading} />}
      {error && <ErrorState message={getApiErrorMessage(error)} />}

      {!isLoading && !error && (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState label={t.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50/90 dark:bg-slate-800/60 text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3.5">Brand</th>
                    <th className="px-4 py-3.5">Series</th>
                    <th className="px-4 py-3.5">Country</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{b.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">{b.slug}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        {Array.isArray(b.series) && b.series.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {b.series.map((s) => (
                              <span
                                key={s}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                              >
                                {s}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSeries(b, s)}
                                  className="text-slate-400 hover:text-rose-600 transition"
                                  title={`Remove ${s}`}
                                  aria-label={`Remove ${s}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">{b.country || '—'}</td>
                      <td className="px-4 py-3.5"><Badge tone={b.status === 'active' ? 'green' : 'slate'}>{b.status}</Badge></td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(b)}
                            className="text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg p-1.5"
                            aria-label="Edit brand"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => deleteMutation.mutate(b.id)}
                            className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg p-1.5"
                            aria-label="Delete brand"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
