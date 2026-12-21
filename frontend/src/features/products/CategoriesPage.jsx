import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Tags, CheckCircle2, Plus, Edit3, Trash2, Search, RotateCcw, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const EMPTY_FORM = { name: '', nameKm: '', slug: '', description: '', status: 'active' };

export function CategoriesPage() {
  const { t, lang } = useApp();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);

  const { data: categories = [], isLoading, error } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiClient.get('/categories', { params: { limit: 200 } })).data.data,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['categories'] });
    qc.invalidateQueries({ queryKey: ['public-categories'] });
  };

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editing?.id ? apiClient.patch(`/categories/${editing.id}`, payload) : apiClient.post('/categories', payload),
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
    mutationFn: (id) => apiClient.delete(`/categories/${id}`),
    onSuccess: () => invalidate(),
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setShowModal(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({
      name: c.name || '',
      nameKm: c.nameKm || '',
      slug: c.slug || '',
      description: c.description || '',
      status: c.status || 'active',
    });
    setErrorMsg('');
    setShowModal(true);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) =>
      `${c.name} ${c.nameKm || ''} ${c.slug || ''} ${c.description || ''}`.toLowerCase().includes(q)
    );
  }, [categories, search]);

  const statCards = [
    { label: 'Total Categories', value: categories.length, sub: 'Product groups', icon: Tags, tone: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: 'Active Categories', value: categories.filter((c) => c.status === 'active').length, sub: 'Visible on store navbar & POS', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
  ];

  return (
    <div className="space-y-5 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.productCategories || 'Product Categories'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Organize electronics products &amp; storefront top navigation categories
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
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
                  {editing ? 'Edit Category' : 'New Product Category'}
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
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveMutation.mutate(form);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Name (English) *</label>
                    <input required placeholder="e.g. Laptops" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Name (Khmer)</label>
                    <input placeholder="e.g. កុំព្យូទ័រយួរដៃ" value={form.nameKm} onChange={(e) => setForm({ ...form, nameKm: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Slug (optional)</label>
                    <input placeholder="auto-generated if empty" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Description</label>
                  <textarea rows={2} placeholder="Short description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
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
              placeholder="Search categories by name or slug..."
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

      {errorMsg && !showModal && <ErrorState message={errorMsg} />}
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
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Slug</th>
                    <th className="px-4 py-3.5">Description</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {lang === 'km' && c.nameKm ? c.nameKm : c.name}
                        </p>
                        {c.nameKm && lang !== 'km' && <p className="text-xs text-slate-400">{c.nameKm}</p>}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500">{c.slug}</td>
                      <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">{c.description || '—'}</td>
                      <td className="px-4 py-3.5"><Badge tone={c.status === 'active' ? 'green' : 'slate'}>{c.status}</Badge></td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(c)}
                            className="text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg p-1.5"
                            aria-label="Edit category"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => deleteMutation.mutate(c.id)}
                            className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg p-1.5"
                            aria-label="Delete category"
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
