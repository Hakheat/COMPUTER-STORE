import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Tags,
  CheckCircle2,
  Plus,
  Edit3,
  Trash2,
  Search,
  RotateCcw,
  X,
  Upload,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const EMPTY_FORM = { name: '', nameKm: '', slug: '', logoUrl: '', description: '', status: 'active' };

// Map English & Khmer category keywords to Iconify Lucide icon names
const CATEGORY_ICON_RULES = [
  { keys: ['laptop', 'notebook', 'macbook', 'ultrabook', 'កុំព្យូទ័រយួរដៃ'], icon: 'laptop' },
  { keys: ['desktop', 'all-in-one', 'pc', 'workstation', 'tower', 'កុំព្យូទ័រលើតុ'], icon: 'pc-case' },
  { keys: ['smartphone', 'phone', 'mobile', 'iphone', 'android', 'ទូរស័ព្ទ'], icon: 'smartphone' },
  { keys: ['tablet', 'ipad', 'ថេប្លេត'], icon: 'tablet' },
  { keys: ['monitor', 'display', 'screen', 'អេក្រង់'], icon: 'monitor' },
  { keys: ['accessory', 'accessories', 'gadget', 'គ្រឿងបន្លាស់', 'ឧបករណ៍'], icon: 'headphones' },
  { keys: ['headphone', 'headset', 'earphone', 'earbud', 'airpod', 'audio', 'កាស'], icon: 'headphones' },
  { keys: ['speaker', 'sound', 'woofer', 'soundbar', 'បាស', 'ធុងបាស'], icon: 'speaker' },
  { keys: ['keyboard', 'ក្តារចុច'], icon: 'keyboard' },
  { keys: ['mouse', 'trackpad', 'កណ្តុរ'], icon: 'mouse' },
  { keys: ['printer', 'scanner', 'ink', 'toner', 'ព្រីន'], icon: 'printer' },
  { keys: ['camera', 'webcam', 'lens', 'drone', 'កាមេរ៉ា'], icon: 'camera' },
  { keys: ['watch', 'smartwatch', 'wearable', 'band', 'នាឡិកា'], icon: 'watch' },
  { keys: ['storage', 'ssd', 'hdd', 'hard drive', 'flash', 'usb', 'memory', 'card'], icon: 'hard-drive' },
  { keys: ['component', 'cpu', 'gpu', 'ram', 'motherboard', 'chip', 'processor', 'vga'], icon: 'cpu' },
  { keys: ['network', 'router', 'wifi', 'modem', 'switch', 'lan', 'រ៉ោតទ័រ'], icon: 'router' },
  { keys: ['game', 'gaming', 'console', 'controller', 'playstation', 'xbox', 'ហ្គេម'], icon: 'gamepad-2' },
  { keys: ['tv', 'television', 'projector', 'ទូរទស្សន៍'], icon: 'tv' },
  { keys: ['charger', 'adapter', 'cable', 'powerbank', 'battery', 'power', 'ឆ្នាំងសាក'], icon: 'battery-charging' },
  { keys: ['mic', 'microphone', 'stream', 'មីក្រូហ្វូន'], icon: 'mic' },
  { keys: ['bag', 'case', 'sleeve', 'backpack', 'កាបូប'], icon: 'briefcase' },
  { keys: ['software', 'license', 'app', 'antivirus', 'windows', 'office'], icon: 'package' },
];

function detectCategoryLogo(name, nameKm = '', slug = '') {
  const haystack = `${name || ''} ${nameKm || ''} ${slug || ''}`.trim().toLowerCase();
  if (!haystack) return '';
  for (const rule of CATEGORY_ICON_RULES) {
    if (rule.keys.some((k) => haystack.includes(k))) {
      return `https://api.iconify.design/lucide/${rule.icon}.svg?color=%232563eb&width=96&height=96`;
    }
  }
  return '';
}

function getCategoryInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function CategoryLogo({ src, name, size = 'md' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass = size === 'lg' ? 'h-16 w-16 rounded-2xl p-2' : 'h-10 w-10 rounded-xl p-1.5';
  const textClass = size === 'lg' ? 'text-lg' : 'text-xs';

  if (src && !failed) {
    const isVectorIcon = src.includes('api.iconify.design');
    return (
      <div
        className={`${sizeClass} shrink-0 ${
          isVectorIcon
            ? 'bg-blue-50/90 dark:bg-blue-950/50 border-blue-200/70 dark:border-blue-800/60'
            : 'bg-white border-slate-200/80 dark:border-slate-700'
        } border flex items-center justify-center overflow-hidden shadow-xs`}
      >
        <img
          src={src}
          alt={name || 'Category logo'}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 bg-gradient-to-br from-blue-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 ${textClass}`}
    >
      {getCategoryInitials(name)}
    </div>
  );
}

export function CategoriesPage() {
  const { t, lang } = useApp();
  const qc = useQueryClient();
  const fileInputRef = useRef(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoAutoLocked, setLogoAutoLocked] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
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
    setLogoAutoLocked(false);
    setShowMoreOptions(false);
    setErrorMsg('');
    setShowModal(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({
      name: c.name || '',
      nameKm: c.nameKm || '',
      slug: c.slug || '',
      logoUrl: c.logoUrl || detectCategoryLogo(c.name, c.nameKm, c.slug) || '',
      description: c.description || '',
      status: c.status || 'active',
    });
    setLogoAutoLocked(Boolean(c.logoUrl));
    setShowMoreOptions(false);
    setErrorMsg('');
    setShowModal(true);
  }

  function handleNameChange(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (!logoAutoLocked) {
        const detected = detectCategoryLogo(next.name, next.nameKm, next.slug);
        if (detected) next.logoUrl = detected;
      }
      return next;
    });
  }

  function handleAutoDetectLogo() {
    const detected = detectCategoryLogo(form.name, form.nameKm, form.slug);
    if (!detected) {
      setErrorMsg('រកមិនឃើញ Logo ស្វ័យប្រវត្តិសម្រាប់ឈ្មោះនេះទេ សូម Upload ឬដាក់ URL ផ្ទាល់។');
      return;
    }
    setErrorMsg('');
    setLogoAutoLocked(false);
    setForm((prev) => ({ ...prev, logoUrl: detected }));
  }

  async function handleLogoFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('សូមជ្រើសរើសឯកសាររូបភាព (PNG, JPG, WebP, SVG)។');
      return;
    }
    setErrorMsg('');
    setUploadingLogo(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await apiClient.post('/uploads/image', {
        image: dataUrl,
        folder: 'electro-erp/categories',
      });
      const uploadedUrl = res.data?.data?.url || res.data?.url || dataUrl;
      setForm((prev) => ({ ...prev, logoUrl: uploadedUrl }));
      setLogoAutoLocked(true);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const resolvedLogo = form.logoUrl.trim() || detectCategoryLogo(form.name, form.nameKm, form.slug);
    saveMutation.mutate({
      name: form.name,
      nameKm: form.nameKm,
      slug: form.slug,
      logoUrl: resolvedLogo,
      description: form.description,
      status: form.status,
    });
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
            <Card className="relative z-10 w-full max-w-md p-5 sm:p-6 shadow-2xl animate-fade-in-up border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {editing ? 'Edit Category' : 'New Category'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {errorMsg && <div className="mb-4"><ErrorState message={errorMsg} /></div>}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <CategoryLogo src={form.logoUrl} name={form.name || form.nameKm} size="lg" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <input
                      autoFocus
                      required
                      placeholder="Category Name (e.g. Laptops)"
                      value={form.name}
                      onChange={(e) => handleNameChange('name', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-600/80 bg-white dark:bg-slate-900/70 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoFileUpload}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingLogo}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition"
                      >
                        <Upload className="h-3 w-3" />
                        {uploadingLogo ? 'Uploading...' : 'Upload'}
                      </button>
                      <button
                        type="button"
                        onClick={handleAutoDetectLogo}
                        disabled={!form.name.trim() && !form.nameKm.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800/70 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 disabled:opacity-40 transition"
                      >
                        <Sparkles className="h-3 w-3" />
                        Detect
                      </button>
                      {form.logoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, logoUrl: '' }));
                            setLogoAutoLocked(true);
                          }}
                          className="ml-auto rounded-lg p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                          title="Remove logo"
                          aria-label="Remove logo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Name (KH)</label>
                    <input
                      placeholder="កុំព្យូទ័រយួរដៃ"
                      value={form.nameKm}
                      onChange={(e) => handleNameChange('nameKm', e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Description</label>
                  <input
                    placeholder="Business & gaming laptops"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>

                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowMoreOptions((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition"
                  >
                    {showMoreOptions ? '− Hide URL / Slug' : '+ Logo URL / Slug'}
                  </button>
                  {showMoreOptions && (
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700/70 bg-slate-50/50 dark:bg-slate-800/30 p-3">
                      <div className="relative">
                        <ImageIcon className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          placeholder="Logo URL (https://...)"
                          value={form.logoUrl}
                          onChange={(e) => {
                            setForm({ ...form, logoUrl: e.target.value });
                            setLogoAutoLocked(true);
                          }}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 pl-8 pr-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                        />
                      </div>
                      <input
                        placeholder="Slug (auto)"
                        value={form.slug}
                        onChange={(e) => setForm({ ...form, slug: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 px-3 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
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
                        <div className="flex items-center gap-3">
                          <CategoryLogo
                            src={c.logoUrl || detectCategoryLogo(c.name, c.nameKm, c.slug)}
                            name={c.name || c.nameKm}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">
                              {lang === 'km' && c.nameKm ? c.nameKm : c.name}
                            </p>
                            {c.nameKm && lang !== 'km' && <p className="text-xs text-slate-400 truncate">{c.nameKm}</p>}
                          </div>
                        </div>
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
