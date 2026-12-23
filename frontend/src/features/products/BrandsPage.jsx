import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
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

const EMPTY_FORM = { name: '', slug: '', country: '', logoUrl: '', seriesText: '', status: 'active' };

// Map common electronics & computer brand names to Simple Icons slugs
const BRAND_ICON_SLUGS = {
  apple: 'apple',
  iphone: 'apple',
  macbook: 'apple',
  ipad: 'apple',
  asus: 'asus',
  rog: 'republicofgamers',
  'republic of gamers': 'republicofgamers',
  dell: 'dell',
  alienware: 'alienware',
  hp: 'hp',
  'hewlett packard': 'hp',
  lenovo: 'lenovo',
  thinkpad: 'lenovo',
  msi: 'msi',
  acer: 'acer',
  razer: 'razer',
  samsung: 'samsung',
  galaxy: 'samsung',
  lg: 'lg',
  logitech: 'logitech',
  sony: 'sony',
  playstation: 'playstation',
  xiaomi: 'xiaomi',
  redmi: 'xiaomi',
  huawei: 'huawei',
  honor: 'honor',
  oppo: 'oppo',
  vivo: 'vivo',
  oneplus: 'oneplus',
  google: 'google',
  pixel: 'google',
  microsoft: 'microsoft',
  surface: 'microsoft',
  intel: 'intel',
  amd: 'amd',
  ryzen: 'amd',
  nvidia: 'nvidia',
  geforce: 'nvidia',
  gigabyte: 'gigabyte',
  asrock: 'asrock',
  corsair: 'corsair',
  hyperx: 'hyperx',
  steelseries: 'steelseries',
  kingston: 'kingston',
  'western digital': 'westerndigital',
  wd: 'westerndigital',
  seagate: 'seagate',
  sandisk: 'sandisk',
  toshiba: 'toshiba',
  panasonic: 'panasonic',
  philips: 'philips',
  canon: 'canon',
  epson: 'epson',
  brother: 'brother',
  'tp-link': 'tplink',
  tplink: 'tplink',
  netgear: 'netgear',
  cisco: 'cisco',
  ubiquiti: 'ubiquiti',
  dji: 'dji',
  gopro: 'gopro',
  bose: 'bose',
  jbl: 'jbl',
  beats: 'beats',
  sennheiser: 'sennheiser',
  nintendo: 'nintendo',
  benq: 'benq',
  viewsonic: 'viewsonic',
  anker: 'anker',
  cooler: 'coolermaster',
  'cooler master': 'coolermaster',
  nzxt: 'nzxt',
  thermaltake: 'thermaltake',
  elgato: 'elgato',
  wacom: 'wacom',
  blackberry: 'blackberry',
  nokia: 'nokia',
  motorola: 'motorola',
  realme: 'realme',
  nothing: 'nothing',
  synology: 'synology',
  qnap: 'qnap',
  nikon: 'nikon',
  fujifilm: 'fujifilm',
};

function detectBrandLogo(name) {
  const cleaned = String(name || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (BRAND_ICON_SLUGS[cleaned]) {
    return `https://cdn.simpleicons.org/${BRAND_ICON_SLUGS[cleaned]}`;
  }
  const normalized = cleaned.replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (BRAND_ICON_SLUGS[normalized]) {
    return `https://cdn.simpleicons.org/${BRAND_ICON_SLUGS[normalized]}`;
  }
  // Check if any known brand appears as a standalone token in the name
  const tokens = normalized.split(/[\s-]+/).filter(Boolean);
  for (const token of tokens) {
    if (BRAND_ICON_SLUGS[token]) {
      return `https://cdn.simpleicons.org/${BRAND_ICON_SLUGS[token]}`;
    }
  }
  return '';
}

function getBrandInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function BrandLogo({ src, name, size = 'md' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass = size === 'lg' ? 'h-16 w-16 rounded-2xl p-2.5' : 'h-10 w-10 rounded-xl p-1.5';
  const textClass = size === 'lg' ? 'text-lg' : 'text-xs';

  if (src && !failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 bg-white border border-slate-200/80 dark:border-slate-700 flex items-center justify-center overflow-hidden shadow-xs`}
      >
        <img
          src={src}
          alt={name || 'Brand logo'}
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
      {getBrandInitials(name)}
    </div>
  );
}

export function BrandsPage() {
  const { t } = useApp();
  const qc = useQueryClient();
  const fileInputRef = useRef(null);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showSeriesModal, setShowSeriesModal] = useState(false);
  const [seriesForm, setSeriesForm] = useState({ brandId: '', name: '' });
  const [editing, setEditing] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoAutoLocked, setLogoAutoLocked] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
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
    setLogoAutoLocked(false);
    setShowMoreOptions(false);
    setErrorMsg('');
    setShowModal(true);
  }

  function openEdit(b) {
    setEditing(b);
    setForm({
      name: b.name || '',
      slug: b.slug || '',
      country: b.country || '',
      logoUrl: b.logoUrl || detectBrandLogo(b.name) || '',
      seriesText: Array.isArray(b.series) ? b.series.join(', ') : '',
      status: b.status || 'active',
    });
    setLogoAutoLocked(Boolean(b.logoUrl));
    setShowMoreOptions(false);
    setErrorMsg('');
    setShowModal(true);
  }

  function handleBrandNameChange(name) {
    setForm((prev) => {
      const next = { ...prev, name };
      if (!logoAutoLocked) {
        const detected = detectBrandLogo(name);
        if (detected) {
          next.logoUrl = detected;
        }
      }
      return next;
    });
  }

  function handleAutoDetectLogo() {
    const detected = detectBrandLogo(form.name);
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
        folder: 'electro-erp/brands',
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
    const series = form.seriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const resolvedLogo = form.logoUrl.trim() || detectBrandLogo(form.name);
    saveMutation.mutate({
      name: form.name,
      slug: form.slug,
      country: form.country,
      logoUrl: resolvedLogo,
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
            Add Series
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
            <Card className="relative z-10 w-full max-w-md p-5 sm:p-6 shadow-2xl animate-fade-in-up border border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {editing ? 'Edit Brand' : 'New Brand'}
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
                  <BrandLogo src={form.logoUrl} name={form.name} size="lg" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <input
                      autoFocus
                      required
                      placeholder="Brand Name (e.g. ASUS)"
                      value={form.name}
                      onChange={(e) => handleBrandNameChange(e.target.value)}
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
                        disabled={!form.name.trim()}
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

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Series
                  </label>
                  <input
                    placeholder="Vivobook, ZenBook, ROG"
                    value={form.seriesText}
                    onChange={(e) => setForm({ ...form, seriesText: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Country</label>
                    <input
                      placeholder="Taiwan"
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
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
          (() => {
            const selectedBrand = brands.find((b) => b.id === seriesForm.brandId) || null;
            const existingSeries = Array.isArray(selectedBrand?.series) ? selectedBrand.series : [];
            return (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-md" onClick={() => setShowSeriesModal(false)} />
                <Card className="relative z-10 w-full max-w-md p-5 sm:p-6 shadow-2xl animate-fade-in-up border border-slate-200/80 dark:border-slate-700/80">
                  <div className="flex items-center justify-between mb-5">
                    <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                      Add Series
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowSeriesModal(false)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {errorMsg && <div className="mb-4"><ErrorState message={errorMsg} /></div>}
                  <form onSubmit={handleSaveSeries} className="space-y-4">
                    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                      <BrandLogo
                        src={selectedBrand ? selectedBrand.logoUrl || detectBrandLogo(selectedBrand.name) : ''}
                        name={selectedBrand?.name || ''}
                      />
                      <div className="flex-1 min-w-0">
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Brand
                        </label>
                        <select
                          required
                          value={seriesForm.brandId}
                          onChange={(e) => setSeriesForm((p) => ({ ...p, brandId: e.target.value }))}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-600/80 bg-white dark:bg-slate-900/70 px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                        >
                          {brands.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {existingSeries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {existingSeries.map((s) => (
                          <span
                            key={s}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                          >
                            {s}
                            <button
                              type="button"
                              onClick={() => handleRemoveSeries(selectedBrand, s)}
                              className="text-slate-400 hover:text-rose-500 transition"
                              aria-label={`Remove ${s}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                        Series Name *
                      </label>
                      <input
                        autoFocus
                        required
                        placeholder="Vivobook, ZenBook"
                        value={seriesForm.name}
                        onChange={(e) => setSeriesForm((p) => ({ ...p, name: e.target.value }))}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <Button type="button" variant="outline" onClick={() => setShowSeriesModal(false)}>
                        {t.cancel}
                      </Button>
                      <Button type="submit" disabled={seriesMutation.isPending}>
                        {seriesMutation.isPending ? 'Saving...' : t.save}
                      </Button>
                    </div>
                  </form>
                </Card>
              </div>
            );
          })(),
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
                        <div className="flex items-center gap-3">
                          <BrandLogo src={b.logoUrl || detectBrandLogo(b.name)} name={b.name} />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-white truncate">{b.name}</p>
                            <p className="font-mono text-[11px] text-slate-400 truncate">{b.slug}</p>
                          </div>
                        </div>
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
