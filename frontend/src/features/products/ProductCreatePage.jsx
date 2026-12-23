import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Plus, Save, Star, Upload, X } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { Button, Card, ErrorState } from '../../components/ui/index.jsx';

const MAX_IMAGES = 30;
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i;

function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXT_RE.test(file.name || '');
}

function getMimeFromFilename(name) {
  const ext = String(name || '').split('.').pop()?.toLowerCase();
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    bmp: 'image/bmp',
    avif: 'image/avif',
    heic: 'image/heic',
    heif: 'image/heif',
  };
  return map[ext] || 'image/jpeg';
}

async function fileToOptimizedDataUri(file) {
  let rawUri = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  // Normalize missing/octet-stream MIME type (common with iPhone HEIC files)
  if (!rawUri.startsWith('data:image/')) {
    const commaIdx = rawUri.indexOf(',');
    if (commaIdx !== -1) {
      rawUri = `data:${getMimeFromFilename(file.name)};base64,${rawUri.slice(commaIdx + 1)}`;
    }
  }

  // Skip compression for small files (< 800 KB) or non-raster formats
  const mime = file.type || getMimeFromFilename(file.name);
  if (file.size < 800 * 1024 || !/^image\/(jpeg|jpg|png|webp)$/i.test(mime)) {
    return rawUri;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUri);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(rawUri);
    img.src = rawUri;
  });
}

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5';

export function ProductCreatePage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { t } = useApp();
  const { isSuperAdmin, activeBranchId } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ done: 0, total: 0 });
  const [dragActive, setDragActive] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [khrRate, setKhrRate] = useState(Number(import.meta.env.VITE_KHR_EXCHANGE_RATE || 4100));

  const [form, setForm] = useState({
    sku: '',
    barcode: '',
    name: '',
    nameKm: '',
    categoryId: 'cat_laptop',
    subCategory: '',
    brandId: 'brd_apple',
    branchId: activeBranchId || '',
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
    images: [],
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

  const { data: branches = [] } = useQuery({
    queryKey: ['branches'],
    queryFn: async () => (await apiClient.get('/branches')).data.data || [],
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
        branchId: existingProduct.branchId || '',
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
        images: Array.isArray(existingProduct.images) ? existingProduct.images.filter(Boolean) : [],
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

  async function uploadFiles(fileList) {
    const allFiles = Array.from(fileList || []);
    const rawFiles = allFiles.filter(isImageFile);
    if (!rawFiles.length) {
      if (allFiles.length > 0) {
        const msg = 'Unsupported file type. Please choose PNG, JPG, WebP, or HEIC images.';
        setUploadError(msg);
        setErrorMsg(msg);
      }
      return;
    }

    const remainingSlots = Math.max(0, MAX_IMAGES - form.images.length);
    if (remainingSlots <= 0) {
      const msg = `Maximum ${MAX_IMAGES} images allowed per product.`;
      setUploadError(msg);
      setErrorMsg(msg);
      return;
    }

    const files = rawFiles.slice(0, remainingSlots);
    if (rawFiles.length > remainingSlots) {
      const msg = `Only uploaded ${remainingSlots} photo(s) (maximum ${MAX_IMAGES} images per product).`;
      setUploadError(msg);
      setErrorMsg(msg);
    } else {
      setUploadError('');
      setErrorMsg('');
    }

    setUploading(true);
    setUploadProgress({ done: 0, total: files.length });
    const uploadedUrls = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        const dataUri = await fileToOptimizedDataUri(files[i]);
        const { data } = await apiClient.post('/uploads/image', {
          image: dataUri,
          folder: 'electro-erp/products',
        });
        if (data?.data?.url) {
          uploadedUrls.push(data.data.url);
        }
        setUploadProgress({ done: i + 1, total: files.length });
      }
      if (uploadedUrls.length > 0) {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls].slice(0, MAX_IMAGES),
        }));
      }
    } catch (err) {
      if (uploadedUrls.length > 0) {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls].slice(0, MAX_IMAGES),
        }));
      }
      const msg = getApiErrorMessage(err);
      setUploadError(msg);
      setErrorMsg(msg);
    } finally {
      setUploading(false);
      setUploadProgress({ done: 0, total: 0 });
    }
  }

  async function handleFileUpload(e) {
    // Copy FileList BEFORE clearing input value (FileList is live and empties on reset!)
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await uploadFiles(files);
  }

  function handleAddImageUrl() {
    const parts = newImageUrl
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, ...parts].slice(0, MAX_IMAGES),
    }));
    setNewImageUrl('');
  }

  function handleRemoveImage(idx) {
    setForm((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }));
  }

  function handleSetMainImage(idx) {
    if (idx === 0) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [picked] = next.splice(idx, 1);
      next.unshift(picked);
      return { ...prev, images: next };
    });
  }

  function handleMoveImage(idx, dir) {
    setForm((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.images.length) return prev;
      const next = [...prev.images];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return { ...prev, images: next };
    });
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
      branchId: form.branchId ? form.branchId : null,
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
      images: form.images.map((u) => u.trim()).filter(Boolean),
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
            <div>
              <label className={labelCls}>Branch Scope</label>
              <select
                value={form.branchId}
                onChange={(e) => updateField('branchId', e.target.value)}
                className={inputCls}
              >
                {isSuperAdmin && <option value="">Shared (All Branches)</option>}
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.catalogMode === 'separate' ? 'Separate' : 'Shared'})
                  </option>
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

        {/* Section 4: Product Images & Thumbnails (Cloudinary) */}
        <section className="pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Product Images &amp; Thumbnails
              </h2>
            </div>
            <div className="flex items-center gap-3">
              {form.images.length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, images: [] }))}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear all
                </button>
              )}
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                {form.images.length} / {MAX_IMAGES} photos
              </span>
            </div>
          </div>

          {uploadError && <ErrorState message={uploadError} />}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                uploadFiles(e.dataTransfer.files);
              }}
              className={`md:col-span-6 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 cursor-pointer transition ${
                dragActive
                  ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-800/40'
              }`}
            >
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              ) : (
                <Upload className="h-5 w-5 text-slate-400" />
              )}
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 text-center">
                {uploading
                  ? `Uploading ${uploadProgress.done}/${uploadProgress.total} photos...`
                  : 'Click or drag & drop multiple photos (PNG, JPG, WebP, HEIC)'}
              </span>
              {uploading && uploadProgress.total > 0 && (
                <div className="w-full max-w-[220px] h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-1">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${Math.round((uploadProgress.done / uploadProgress.total) * 100)}%` }}
                  />
                </div>
              )}
              <input
                type="file"
                accept="image/*,.heic,.heif"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                disabled={uploading || form.images.length >= MAX_IMAGES}
              />
            </label>

            <div className="md:col-span-6 flex flex-col justify-center">
              <label className={labelCls}>Or paste Image URL(s) (comma or new line)</label>
              <div className="flex gap-2">
                <input
                  placeholder="https://img1.jpg, https://img2.jpg"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddImageUrl();
                    }
                  }}
                  className={inputCls}
                />
                <Button type="button" variant="outline" onClick={handleAddImageUrl} className="shrink-0">
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </div>
          </div>

          {form.images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-1">
              {form.images.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className={`group relative rounded-xl overflow-hidden border bg-white dark:bg-slate-900 ${
                    idx === 0
                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="aspect-square bg-slate-50 dark:bg-slate-800">
                    <img src={url} alt={`Product thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                  </div>

                  {idx === 0 && (
                    <span className="absolute top-1.5 left-1.5 rounded-md bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">
                      Main
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    title="Remove image"
                    aria-label="Remove image"
                    className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600 transition"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  <div className="flex items-center justify-between gap-1 px-1.5 py-1 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-100 dark:border-slate-700/80">
                    <button
                      type="button"
                      onClick={() => handleMoveImage(idx, -1)}
                      disabled={idx === 0}
                      title="Move left"
                      aria-label="Move image left"
                      className="p-0.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetMainImage(idx)}
                      disabled={idx === 0}
                      title={idx === 0 ? 'Main image' : 'Set as main image'}
                      className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1 py-0.5 rounded transition ${
                        idx === 0
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-500 hover:text-blue-600 dark:hover:text-blue-400'
                      }`}
                    >
                      <Star className={`h-3 w-3 ${idx === 0 ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveImage(idx, 1)}
                      disabled={idx === form.images.length - 1}
                      title="Move right"
                      aria-label="Move image right"
                      className="p-0.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </Card>
    </form>
  );
}
