import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Images,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import { apiClient } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { PRODUCTS } from './storeData.js';
import '../../styles/store-page.css';

const TONES = {
  blue: ['#050b1a', '#0b3a63', '#19c6d8'],
  red: ['#12060a', '#5a0d1d', '#ff4b5c'],
  violet: ['#0a0620', '#3a1b8f', '#c05cff'],
  green: ['#04110c', '#0b5a40', '#33f0a8'],
};

const BADGE_LABEL = {
  default: 'DEFAULT COMPANY',
  vip: 'VIP SPECS',
};

const money = (n) => '$' + Number(n || 0).toLocaleString('en-US');

function LaptopSvg({ tone, idKey }) {
  const [a, b, c] = TONES[tone] || TONES.blue;
  return (
    <svg className="cc-pc-img" viewBox="0 0 300 190" role="img" aria-label="Laptop">
      <defs>
        <linearGradient id={`ls-${idKey}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset=".55" stopColor={b} />
          <stop offset="1" stopColor={c} />
        </linearGradient>
        <linearGradient id={`lb-${idKey}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d7dae1" />
          <stop offset="1" stopColor="#8a8f9b" />
        </linearGradient>
      </defs>
      <rect x="38" y="10" width="224" height="140" rx="9" fill="#13161d" />
      <rect x="44" y="16" width="212" height="128" rx="4" fill={`url(#ls-${idKey})`} />
      <path d="M44 122 C100 88 150 134 256 76 L256 144 L44 144Z" fill="#fff" fillOpacity=".14" />
      <circle cx="150" cy="13" r="1.6" fill="#3a3f4b" />
      <path d="M14 150 H286 L274 166 Q272 171 266 171 H34 Q28 171 26 166Z" fill={`url(#lb-${idKey})`} />
      <rect x="116" y="150" width="68" height="5" rx="2.5" fill="#767b87" />
    </svg>
  );
}

function normalizeProduct(p, idx, brandById) {
  const tones = ['blue', 'red', 'violet', 'green'];
  const bObj = brandById.get(p.brandId);
  const brandLabel = bObj?.name || p.logo || '';
  const specsObj = p.specs && typeof p.specs === 'object' ? p.specs : {};
  const imgs = Array.isArray(p.images) ? p.images.filter(Boolean) : p.img ? [p.img] : [];
  const price = Number(p.effectivePrice ?? p.price ?? (Number(p.discountPrice) > 0 ? p.discountPrice : p.sellingPrice) ?? 0);
  const orig = Number(p.originalPrice ?? p.sellingPrice ?? p.old ?? 0);

  return {
    id: p.id || p.specs?.code || `item-${idx}`,
    categoryId: p.categoryId || '',
    subCategory: p.subCategory || '',
    brandId: p.brandId || '',
    brands: Array.isArray(p.brands) ? p.brands : brandLabel ? [brandLabel] : [],
    series: Array.isArray(p.tags) ? p.tags : Array.isArray(p.series) ? p.series : [],
    logo: (brandLabel || p.logo || 'TECH').toUpperCase(),
    sub: p.condition ? String(p.condition).toUpperCase() : p.sub || 'NEW',
    name: p.name,
    nameKm: p.nameKm || '',
    model: p.model || p.sku || p.name,
    old: orig > price ? orig : null,
    price,
    badge: p.badge || (p.featured ? 'vip' : 'default'),
    tone: p.tone || tones[idx % tones.length],
    images: imgs,
    img: imgs[0] || '',
    color: p.color || '',
    warrantyMonths: p.warrantyMonths ?? 0,
    availableStock: typeof p.availableStock === 'number' ? p.availableStock : undefined,
    description: String(p.description || '').trim(),
    specs: {
      cpu: specsObj.cpu || specsObj.processor || '',
      ram: p.ram || specsObj.ram || '',
      ssd: p.storage || specsObj.ssd || specsObj.storage || '',
      display: specsObj.display || specsObj.screen || '',
      gpu: specsObj.gpu || specsObj.graphics || '',
      os: specsObj.os || '',
      extra: specsObj.extra || '',
      code: p.sku || specsObj.code || '',
    },
    free: Array.isArray(p.free) ? p.free : Array.isArray(specsObj.free) ? specsObj.free : [],
  };
}

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, formatMoney, lang } = useApp();

  const [activeIdx, setActiveIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [addedMain, setAddedMain] = useState(false);
  const [addedId, setAddedId] = useState(null);

  useEffect(() => {
    setActiveIdx(0);
    setQty(1);
    setAddedMain(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [id]);

  const { data: apiBrands = [] } = useQuery({
    queryKey: ['public-brands'],
    queryFn: async () => (await apiClient.get('/ecommerce/brands')).data.data || [],
    staleTime: 60_000,
  });

  const { data: apiCategories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await apiClient.get('/ecommerce/categories')).data.data || [],
    staleTime: 60_000,
  });

  const { data: apiCatalog = [] } = useQuery({
    queryKey: ['public-catalog'],
    queryFn: async () => (await apiClient.get('/ecommerce/catalog', { params: { limit: 200 } })).data.data || [],
    staleTime: 30_000,
  });

  const { data: apiProduct, isLoading } = useQuery({
    queryKey: ['public-product', id],
    queryFn: async () => (await apiClient.get(`/ecommerce/products/${id}`)).data.data,
    retry: false,
    enabled: Boolean(id),
  });

  const brandById = useMemo(() => {
    const map = new Map();
    (apiBrands || []).forEach((b) => map.set(b.id, b));
    return map;
  }, [apiBrands]);

  const categoryById = useMemo(() => {
    const map = new Map();
    (apiCategories || []).forEach((c) => map.set(c.id, c));
    return map;
  }, [apiCategories]);

  const allProducts = useMemo(() => {
    if (apiCatalog.length > 0) {
      return apiCatalog.map((p, i) => normalizeProduct(p, i, brandById));
    }
    return PRODUCTS.map((p, i) => normalizeProduct(p, i, brandById));
  }, [apiCatalog, brandById]);

  const product = useMemo(() => {
    if (apiProduct) return normalizeProduct(apiProduct, 0, brandById);
    const decoded = decodeURIComponent(id || '');
    return (
      allProducts.find((p) => p.id === decoded || p.specs?.code === decoded) ||
      null
    );
  }, [apiProduct, allProducts, id, brandById]);

  const similarProducts = useMemo(() => {
    if (!product) return [];
    const others = allProducts.filter((p) => p.id !== product.id);

    const scored = others.map((candidate) => {
      let score = 0;
      if (product.brandId && candidate.brandId === product.brandId) score += 5;
      if (
        product.brands.length > 0 &&
        candidate.brands.some((b) => product.brands.some((pb) => pb.toLowerCase() === b.toLowerCase()))
      ) {
        score += 4;
      }
      if (product.subCategory && candidate.subCategory && candidate.subCategory.toLowerCase() === product.subCategory.toLowerCase()) {
        score += 4;
      }
      if (product.categoryId && candidate.categoryId === product.categoryId) score += 3;
      if (
        product.series.length > 0 &&
        candidate.series.some((s) => product.series.some((ps) => ps.toLowerCase() === s.toLowerCase()))
      ) {
        score += 2;
      }
      const priceDiff = Math.abs((candidate.price || 0) - (product.price || 0));
      if (priceDiff <= 300) score += 2;
      else if (priceDiff <= 600) score += 1;

      return { candidate, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 12).map((s) => s.candidate);
  }, [allProducts, product]);

  const images = product?.images || [];
  const currentImg = images[activeIdx] || '';

  useEffect(() => {
    const onKeyDown = (e) => {
      if (images.length < 2) return;
      if (e.key === 'ArrowLeft') setActiveIdx((i) => (i - 1 + images.length) % images.length);
      else if (e.key === 'ArrowRight') setActiveIdx((i) => (i + 1) % images.length);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [images.length]);

  if (isLoading && !product) {
    return (
      <div className="cc-wrap py-16 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="cc-wrap py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Product not found</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          This product may have been removed or is currently unavailable.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[#2d22e0] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#241ab8] transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Store
        </Link>
      </div>
    );
  }

  const categoryName = product.categoryId ? categoryById.get(product.categoryId)?.name : '';
  const hasStockInfo = typeof product.availableStock === 'number';
  const outOfStock = hasStockInfo && product.availableStock <= 0;

  const specRows = [
    product.specs?.cpu ? { label: 'CPU', value: product.specs.cpu } : null,
    product.specs?.ram ? { label: 'RAM', value: product.specs.ram } : null,
    product.specs?.ssd ? { label: 'Storage', value: product.specs.ssd } : null,
    product.specs?.display ? { label: 'Display', value: product.specs.display } : null,
    product.specs?.gpu ? { label: 'GPU', value: product.specs.gpu } : null,
    product.specs?.os ? { label: 'OS', value: product.specs.os } : null,
    product.color ? { label: 'Color', value: product.color } : null,
    product.model ? { label: 'Model', value: product.model } : null,
    product.specs?.code ? { label: 'Code / SKU', value: product.specs.code } : null,
    product.specs?.extra ? { label: 'Info', value: product.specs.extra } : null,
  ].filter(Boolean);

  const freeList = Array.isArray(product.free) ? product.free.filter(Boolean) : [];

  function handleAddMain(goToCart = false) {
    if (outOfStock) return;
    addToCart(
      {
        id: product.id,
        name: product.name,
        price: Number(product.price || 0),
        img: images[0] || '',
        sku: product.specs?.code || '',
      },
      qty
    );
    if (goToCart) {
      navigate('/cart');
      return;
    }
    setAddedMain(true);
    setTimeout(() => setAddedMain(false), 1800);
  }

  return (
    <div key={product.id} className="cc-store animate-fade-in-up overflow-x-hidden">
      <div className="cc-wrap py-4 sm:py-8 space-y-8 sm:space-y-12">
        {/* Breadcrumb & Back */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Link to="/" className="hover:text-[#2d22e0] dark:hover:text-indigo-400">
              {lang === 'km' ? 'ទំព័រដើម' : 'Home'}
            </Link>
            {categoryName && (
              <>
                <span>/</span>
                <Link
                  to={`/?categoryId=${encodeURIComponent(product.categoryId)}`}
                  className="hover:text-[#2d22e0] dark:hover:text-indigo-400"
                >
                  {categoryName}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="text-slate-900 dark:text-slate-100 font-semibold truncate max-w-[260px]">
              {product.name}
            </span>
          </nav>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#2d22e0] hover:text-[#2d22e0] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {lang === 'km' ? 'ត្រឡប់ទៅផលិតផល' : 'Back to Products'}
          </Link>
        </div>

        {/* Main Product Section */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 lg:p-8 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left: Main Image & Thumbnails */}
            <div className="lg:col-span-6 space-y-3 min-w-0">
              <div className="relative aspect-[4/3] w-full rounded-xl sm:rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-center p-3 sm:p-5">
                {currentImg ? (
                  <img
                    src={currentImg}
                    alt={`${product.name} - ${activeIdx + 1}`}
                    className="max-h-full max-w-full object-contain rounded-xl transition-all duration-200"
                  />
                ) : (
                  <LaptopSvg tone={product.tone} idKey={`detail-${product.id}`} />
                )}

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveIdx((i) => (i - 1 + images.length) % images.length)}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center hover:scale-105 transition"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveIdx((i) => (i + 1) % images.length)}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center hover:scale-105 transition"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-semibold text-white">
                      {activeIdx + 1} / {images.length}
                    </span>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory">
                  {images.map((imgUrl, idx) => (
                    <button
                      key={`${imgUrl}-${idx}`}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      aria-label={`View image ${idx + 1}`}
                      className={`relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 snap-start rounded-xl overflow-hidden border-2 bg-slate-50 dark:bg-slate-800 transition ${
                        idx === activeIdx
                          ? 'border-[#2d22e0] dark:border-indigo-400 ring-2 ring-[#2d22e0]/20'
                          : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt={`Thumbnail ${idx + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Product Info & Actions */}
            <div className="lg:col-span-6 flex flex-col gap-4 sm:gap-5 min-w-0">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                    {product.logo}
                  </span>
                  <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">
                    {product.sub}
                  </span>
                  {product.badge === 'vip' && (
                    <span className="rounded-full bg-[#e8202b] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                      VIP SPECS
                    </span>
                  )}
                  {product.warrantyMonths > 0 && (
                    <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {product.warrantyMonths}m Warranty
                    </span>
                  )}
                  {hasStockInfo && (
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                        outOfStock
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {outOfStock ? 'Out of stock' : `In stock (${product.availableStock})`}
                    </span>
                  )}
                </div>

                <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 dark:text-white leading-tight break-words">
                  {product.name}
                </h1>
                {product.nameKm && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">{product.nameKm}</p>
                )}
              </div>

              <div className="flex items-baseline gap-3 pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800">
                <span className="text-2xl sm:text-4xl font-black text-[#e11d28] tabular-nums">
                  {formatMoney(product.price)}
                </span>
                {product.old && product.old > product.price && (
                  <s className="text-base sm:text-lg text-slate-400 tabular-nums">{formatMoney(product.old)}</s>
                )}
              </div>

              {product.description && (
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                  {product.description}
                </p>
              )}

              {specRows.length > 0 && (
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                    {lang === 'km' ? 'លក្ខណៈបច្ចេកទេស' : 'Specifications'}
                  </h2>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    {specRows.map((row) => (
                      <div key={row.label} className="flex gap-2">
                        <dt className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}:</dt>
                        <dd className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {freeList.length > 0 && (
                <div className="text-sm text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">Free Included:</p>
                  <ul className="list-disc pl-5 space-y-0.5 text-xs sm:text-sm">
                    {freeList.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Quantity & Action Buttons */}
              <div className="pt-3 space-y-2.5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2.5 sm:contents">
                    <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="h-11 w-10 sm:w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-l-xl"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-9 sm:w-11 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQty((q) =>
                            hasStockInfo && product.availableStock > 0
                              ? Math.min(product.availableStock, q + 1)
                              : q + 1
                          )
                        }
                        aria-label="Increase quantity"
                        className="h-11 w-10 sm:w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-r-xl"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => handleAddMain(false)}
                      className={`flex-1 min-w-[140px] h-11 px-4 sm:px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition shadow-sm ${
                        outOfStock
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          : addedMain
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-[#2d22e0] hover:bg-[#241ab8] text-white'
                      }`}
                    >
                      {addedMain ? (
                        <>
                          <Check className="h-4 w-4" />
                          Added to Cart
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          {outOfStock ? 'Out of Stock' : 'Add to Cart'}
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => handleAddMain(true)}
                    className="w-full sm:w-auto sm:flex-1 sm:min-w-[140px] h-11 px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 border border-[#2d22e0] text-[#2d22e0] dark:border-indigo-400 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition disabled:opacity-40"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Buy Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Similar / Related Products Section */}
        {similarProducts.length > 0 && (
          <section className="space-y-4 pb-10" aria-label="Similar products">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {lang === 'km' ? 'ផលិតផលស្រដៀងគ្នា' : 'Similar Products'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {lang === 'km'
                    ? 'ផលិតផលផ្សេងទៀតដែលអ្នកប្រហែលជាចាប់អារម្មណ៍'
                    : 'Explore more products similar to this item'}
                </p>
              </div>
              <Link
                to="/"
                className="text-xs sm:text-sm font-bold text-[#2d22e0] dark:text-indigo-400 hover:underline shrink-0"
              >
                {lang === 'km' ? 'មើលទាំងអស់ →' : 'View All →'}
              </Link>
            </div>

            <div className="cc-pgrid">
              {similarProducts.map((p, idx) => {
                const pKey = p.id;
                const specItems = [
                  p.specs?.cpu ? { key: 'cpu', label: 'CPU', value: p.specs.cpu, cls: 'cpu' } : null,
                  p.specs?.ram ? { key: 'ram', label: 'RAM', value: p.specs.ram, bold: true } : null,
                  p.specs?.ssd ? { key: 'ssd', label: 'SSD', value: p.specs.ssd } : null,
                  p.specs?.code ? { key: 'code', label: 'Code', value: p.specs.code } : null,
                ].filter(Boolean);

                return (
                  <article
                    key={pKey || idx}
                    className="cc-pc"
                    tabIndex={0}
                    onClick={() => navigate(`/products/${encodeURIComponent(pKey)}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/products/${encodeURIComponent(pKey)}`);
                      }
                    }}
                  >
                    <div className="cc-pc-brand">
                      <b>{p.logo}</b>
                      <em>{p.sub}</em>
                    </div>

                    <div className="cc-pc-img-wrap">
                      {p.img ? (
                        <img className="cc-pc-img" src={p.img} alt={p.name} loading="lazy" />
                      ) : (
                        <LaptopSvg tone={p.tone} idKey={`sim-${pKey}-${idx}`} />
                      )}
                      {p.images.length > 1 && (
                        <span className="cc-pc-img-count" title={`${p.images.length} photos`}>
                          <Images className="h-3 w-3" />
                          {p.images.length}
                        </span>
                      )}
                    </div>

                    {p.badge ? (
                      <span className={`cc-badge ${p.badge}`}>{BADGE_LABEL[p.badge]}</span>
                    ) : (
                      <span className="cc-badge none" />
                    )}

                    <h3>{p.name}</h3>

                    <div className="cc-price">
                      {p.old && p.old > p.price ? <s>{money(p.old)}</s> : null}
                      <b>{money(p.price)}</b>
                    </div>

                    {specItems.length > 0 && (
                      <ul className="cc-specs">
                        {specItems.map((row) => (
                          <li key={row.key}>
                            {`- ${row.label} : `}
                            {row.cls ? (
                              <b className={row.cls}>{row.value}</b>
                            ) : row.bold ? (
                              <b>{row.value}</b>
                            ) : (
                              row.value
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="cc-pc-actions">
                      <button
                        type="button"
                        className={`cc-btn-cart ${addedId === pKey ? 'added' : ''}`}
                        disabled={typeof p.availableStock === 'number' && p.availableStock <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          addToCart({
                            id: pKey,
                            name: p.name,
                            price: Number(p.price || 0),
                            img: p.img || '',
                            sku: p.specs?.code || '',
                          });
                          setAddedId(pKey);
                          setTimeout(() => {
                            setAddedId((cur) => (cur === pKey ? null : cur));
                          }, 1400);
                        }}
                      >
                        {addedId === pKey ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>
                              {typeof p.availableStock === 'number' && p.availableStock <= 0
                                ? 'Out'
                                : 'Add to Cart'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
