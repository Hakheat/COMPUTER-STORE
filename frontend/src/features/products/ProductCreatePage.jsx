import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Upload, Loader2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Button, Card, ErrorState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5';

export function ProductCreatePage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { t } = useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [khrRate, setKhrRate] = useState(Number(import.meta.env.VITE_KHR_EXCHANGE_RATE || 4100));

  const [form, setForm] = useState({
    sku: '',
    barcode: '',
    name: '',
    nameKm: '',
    categoryId: 'cat_laptop',
    subCategory: '',
    brandId: 'brd_apple',
    model: '',
    costPrice: '',
    sellingPrice: '',
    wholesalePrice: '',
    discountPrice: '',
    color: '',
    storage: '',
    ram: '',
    condition: 'new',
    warrantyMonths: 12,
    lowStockThreshold: 5,
    status: 'active',
    trackSerial: true,
    featured: false,
    imageUrl: '',
    description: '',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiClient.get('/categories', { params: { limit: 100 } })).data.data,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: async () => (await apiClient.get('/brands', { params: { limit: 100 } })).data.data,
  });

  const { data: existingProduct, isLoading: loadingProduct } = useQuery({
    queryKey: ['product', id],
    queryFn: async () => (await apiClient.get(`/products/${id}`)).data.data,
    enabled: isEdit,
  });

  useEffect(() => {
    if (existingProduct) {
      if (existingProduct.khrExchangeRate) setKhrRate(Number(existingProduct.khrExchangeRate));
      setForm({
        sku: existingProduct.sku || '',
        barcode: existingProduct.barcode || '',
        name: existingProduct.name || '',
        nameKm: existingProduct.nameKm || '',
        categoryId: existingProduct.categoryId || 'cat_laptop',
        subCategory: existingProduct.subCategory || '',
        brandId: existingProduct.brandId || 'brd_apple',
        model: existingProduct.model || '',
        costPrice: existingProduct.costPrice ?? '',
        sellingPrice: existingProduct.sellingPrice ?? '',
        wholesalePrice: existingProduct.wholesalePrice ?? '',
        discountPrice: existingProduct.discountPrice ?? '',
        color: existingProduct.color || '',
        storage: existingProduct.storage || '',
        ram: existingProduct.ram || '',
        condition: existingProduct.condition || 'new',
        warrantyMonths: existingProduct.warrantyMonths ?? 12,
        lowStockThreshold: existingProduct.lowStockThreshold ?? 5,
        status: existingProduct.status || 'active',
        trackSerial: Boolean(existingProduct.trackSerial),
        featured: Boolean(existingProduct.featured),
        imageUrl: Array.isArray(existingProduct.images) && existingProduct.images[0] ? existingProduct.images[0] : '',
        description: existingProduct.description || '',
      });
    }
  }, [existingProduct]);

  const saveMutation = useMutation({
    mutationFn: (payload) => (isEdit ? apiClient.patch(`/products/${id}`, payload) : apiClient.post('/products', payload)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      if (isEdit) qc.invalidateQueries({ queryKey: ['product', id] });
      qc.invalidateQueries({ queryKey: ['public-catalog'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      navigate('/admin/products');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updatePriceFromKhr(usdKey, khrVal) {
    const rate = Math.max(1, Number(khrRate || 4100));
    if (khrVal === '') {
      updateField(usdKey, '');
      return;
    }
    const usd = Number(khrVal) / rate;
    updateField(usdKey, Number.isFinite(usd) ? usd.toFixed(2) : '');
  }

  function toKhrDisplay(usdVal) {
    if (usdVal === '' || usdVal === null || usdVal === undefined) return '';
    const rate = Math.max(1, Number(khrRate || 4100));
    return Math.round(Number(usdVal) * rate);
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    try {
      const dataUri = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const { data } = await apiClient.post('/uploads/image', {
        image: dataUri,
        folder: 'electro-erp/products',
      });
      updateField('imageUrl', data.data.url);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');
    const rate = Math.max(1, Number(khrRate || 4100));
    const costUsd = Number(form.costPrice || 0);
    const sellUsd = Number(form.sellingPrice || 0);
    const wholesaleUsd = form.wholesalePrice !== '' ? Number(form.wholesalePrice) : null;
    const discountUsd = form.discountPrice !== '' ? Number(form.discountPrice) : null;
    saveMutation.mutate({
      sku: form.sku.trim(),
      barcode: form.barcode.trim() || null,
      name: form.name.trim(),
      nameKm: form.nameKm.trim(),
      categoryId: form.categoryId,
      subCategory: form.subCategory.trim(),
      brandId: form.brandId,
      model: form.model.trim(),
      costPrice: costUsd,
      sellingPrice: sellUsd,
      wholesalePrice: wholesaleUsd,
      discountPrice: discountUsd,
      khrExchangeRate: rate,
      costPriceKhr: Math.round(costUsd * rate),
      sellingPriceKhr: Math.round(sellUsd * rate),
      wholesalePriceKhr: wholesaleUsd !== null ? Math.round(wholesaleUsd * rate) : null,
      discountPriceKhr: discountUsd !== null ? Math.round(discountUsd * rate) : null,
      color: form.color.trim() || null,
      storage: form.storage.trim() || null,
      ram: form.ram.trim() || null,
      condition: form.condition,
      warrantyMonths: Number(form.warrantyMonths || 0),
      lowStockThreshold: Number(form.lowStockThreshold || 0),
      status: form.status,
      trackSerial: Boolean(form.trackSerial),
      featured: Boolean(form.featured),
      images: form.imageUrl.trim() ? [form.imageUrl.trim()] : [],
      description: form.description.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/products"
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Back to products"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {isEdit ? 'Edit Product' : t.addProduct}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEdit ? 'Update product details in the electronics catalog' : 'Create a new product in the electronics catalog'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/products">
            <Button type="button" variant="outline">{t.cancel}</Button>
          </Link>
          <Button type="submit" disabled={saveMutation.isPending || (isEdit && loadingProduct)}>
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : t.save}
          </Button>
        </div>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}

      {/* Single Clean Unified Card */}
      <Card className="p-6 sm:p-7 divide-y divide-slate-100 dark:divide-slate-800 space-y-6">
        {/* Section 1: Basic Information */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Basic Information</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>SKU *</label>
              <input required placeholder="e.g. APL-MBP16-M3" value={form.sku} onChange={(e) => updateField('sku', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Barcode</label>
              <input placeholder="e.g. 194253700099" value={form.barcode} onChange={(e) => updateField('barcode', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Category *</label>
              <select value={form.categoryId} onChange={(e) => updateField('categoryId', e.target.value)} className={inputCls}>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Product Name (English) *</label>
              <input required placeholder="e.g. MacBook Pro 16 M3" value={form.name} onChange={(e) => updateField('name', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Product Name (Khmer)</label>
              <input placeholder="ឈ្មោះផលិតផលជាភាសាខ្មែរ" value={form.nameKm} onChange={(e) => updateField('nameKm', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Brand *</label>
              <select
                value={form.brandId}
                onChange={(e) => {
                  const nextBrandId = e.target.value;
                  const nextBrand = brands.find((b) => b.id === nextBrandId);
                  const nextSeries = Array.isArray(nextBrand?.series) ? nextBrand.series : [];
                  setForm((prev) => ({
                    ...prev,
                    brandId: nextBrandId,
                    subCategory: nextSeries.includes(prev.subCategory) ? prev.subCategory : '',
                  }));
                }}
                className={inputCls}
              >
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Brand Series / Sub-Category</label>
              <select
                value={form.subCategory}
                onChange={(e) => updateField('subCategory', e.target.value)}
                className={inputCls}
              >
                <option value="">— Select Series / Sub-Category —</option>
                {(brands.find((b) => b.id === form.brandId)?.series || []).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea rows={2} placeholder="Product specs, highlights, box contents..." value={form.description} onChange={(e) => updateField('description', e.target.value)} className={inputCls} />
          </div>
        </section>

        {/* Section 2: Pricing (USD & KHR) */}
        <section className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Pricing (USD &amp; KHR ៛)</h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium text-slate-500">Rate: 1 USD =</span>
              <input
                type="number"
                min="1"
                step="1"
                value={khrRate}
                onChange={(e) => setKhrRate(e.target.value)}
                className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-right tabular-nums"
              />
              <span className="font-semibold text-slate-600 dark:text-slate-300">៛</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { key: 'costPrice', label: 'Cost Price', required: true },
              { key: 'sellingPrice', label: 'Selling Price', required: true },
              { key: 'wholesalePrice', label: 'Wholesale Price', required: false },
              { key: 'discountPrice', label: 'Discount Price', required: false },
            ].map((field) => (
              <div key={field.key} className="space-y-2">
                <label className={labelCls}>
                  {field.label}{field.required ? ' *' : ''}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">$</span>
                  <input
                    required={field.required}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={form[field.key]}
                    onChange={(e) => updateField(field.key, e.target.value)}
                    className={`${inputCls} pl-7 tabular-nums`}
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-600">៛</span>
                  <input
                    type="number"
                    step="100"
                    min="0"
                    placeholder="0"
                    value={toKhrDisplay(form[field.key])}
                    onChange={(e) => updatePriceFromKhr(field.key, e.target.value)}
                    className={`${inputCls} pl-7 tabular-nums`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Specs, Inventory & Warranty */}
        <section className="pt-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Specifications, Inventory &amp; Warranty</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelCls}>Model</label>
              <input placeholder="e.g. A2991" value={form.model} onChange={(e) => updateField('model', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Color</label>
              <input placeholder="e.g. Space Black" value={form.color} onChange={(e) => updateField('color', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Storage</label>
              <input placeholder="e.g. 512GB" value={form.storage} onChange={(e) => updateField('storage', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>RAM</label>
              <input placeholder="e.g. 16GB" value={form.ram} onChange={(e) => updateField('ram', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={form.status} onChange={(e) => updateField('status', e.target.value)} className={inputCls}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Condition</label>
              <select value={form.condition} onChange={(e) => updateField('condition', e.target.value)} className={inputCls}>
                <option value="new">New</option>
                <option value="used">Used</option>
                <option value="refurbished">Refurbished</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Warranty (months)</label>
              <input type="number" min="0" value={form.warrantyMonths} onChange={(e) => updateField('warrantyMonths', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Low Stock Alert</label>
              <input type="number" min="0" value={form.lowStockThreshold} onChange={(e) => updateField('lowStockThreshold', e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-sm">
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" checked={form.trackSerial} onChange={(e) => updateField('trackSerial', e.target.checked)} className="rounded" />
              Track IMEI / Serial Number
            </label>
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
              <input type="checkbox" checked={form.featured} onChange={(e) => updateField('featured', e.target.checked)} className="rounded" />
              Featured on Storefront
            </label>
          </div>
        </section>

        {/* Section 4: Product Image (Cloudinary) */}
        <section className="pt-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Product Image</h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <label className="md:col-span-5 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-800/40 p-5 cursor-pointer transition">
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              ) : (
                <Upload className="h-5 w-5 text-slate-400" />
              )}
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 text-center">
                {uploading ? 'Uploading to Cloudinary...' : 'Click to upload image (PNG, JPG, WebP)'}
              </span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" disabled={uploading} />
            </label>

            <div className="md:col-span-5">
              <label className={labelCls}>Or paste Image URL</label>
              <input placeholder="https://..." value={form.imageUrl} onChange={(e) => updateField('imageUrl', e.target.value)} className={inputCls} />
            </div>

            <div className="md:col-span-2 flex justify-center">
              {form.imageUrl ? (
                <img src={form.imageUrl} alt="Preview" className="h-24 w-24 object-cover rounded-xl border border-slate-200 dark:border-slate-700" />
              ) : (
                <div className="h-24 w-24 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center text-[11px] text-slate-400">
                  Preview
                </div>
              )}
            </div>
          </div>
        </section>
      </Card>
    </form>
  );
}
