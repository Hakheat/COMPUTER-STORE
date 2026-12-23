import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext.jsx';

export function ProductDetailModal({ product, onClose, renderFallback }) {
  const { addToCart, formatMoney } = useApp();
  const [activeIdx, setActiveIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const images = Array.isArray(product?.images) && product.images.length > 0
    ? product.images.filter(Boolean)
    : product?.img
      ? [product.img]
      : [];

  useEffect(() => {
    setActiveIdx(0);
    setQty(1);
    setAdded(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && images.length > 1) {
        setActiveIdx((i) => (i - 1 + images.length) % images.length);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setActiveIdx((i) => (i + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [product, images.length, onClose]);

  if (!product) return null;

  const currentImg = images[activeIdx] || '';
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

  function handleAdd() {
    if (outOfStock) return;
    addToCart(
      {
        id: product.id || product.specs?.code || product.name,
        name: product.name,
        price: Number(product.price || 0),
        img: images[0] || '',
        sku: product.specs?.code || '',
      },
      qty
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="sticky top-3 float-right mr-3 mt-3 z-20 h-9 w-9 rounded-full bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition shadow-sm"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-5 sm:p-7 clear-none">
          {/* Left: Gallery & Thumbnails */}
          <div className="md:col-span-6 space-y-3">
            <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-center p-4">
              {currentImg ? (
                <img
                  src={currentImg}
                  alt={`${product.name} - ${activeIdx + 1}`}
                  className="max-h-full max-w-full object-contain rounded-lg transition-all duration-200"
                />
              ) : (
                renderFallback?.(product)
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((i) => (i - 1 + images.length) % images.length)}
                    aria-label="Previous image"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow flex items-center justify-center hover:scale-105 transition"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIdx((i) => (i + 1) % images.length)}
                    aria-label="Next image"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow flex items-center justify-center hover:scale-105 transition"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 rounded-full bg-slate-900/70 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    {activeIdx + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {/* Thumbnail Strip */}
            {images.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`relative h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 rounded-xl overflow-hidden border-2 bg-slate-50 dark:bg-slate-800 transition ${
                      idx === activeIdx
                        ? 'border-[#2d22e0] dark:border-indigo-400 ring-2 ring-[#2d22e0]/20'
                        : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`Thumbnail ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Info & Actions */}
          <div className="md:col-span-6 flex flex-col gap-4 pr-0 md:pr-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-800 dark:text-slate-200">
                  {product.logo}
                </span>
                <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">
                  {product.sub || 'NEW'}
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

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug">
                {product.name}
              </h2>
              {product.nameKm && (
                <p className="text-sm text-slate-500 dark:text-slate-400">{product.nameKm}</p>
              )}
            </div>

            <div className="flex items-baseline gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-3xl font-black text-[#e11d28] tabular-nums">
                {formatMoney(product.price)}
              </span>
              {product.old && product.old > product.price && (
                <s className="text-base text-slate-400 tabular-nums">
                  {formatMoney(product.old)}
                </s>
              )}
            </div>

            {product.description && (
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {product.description}
              </p>
            )}

            {specRows.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                  Specifications
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {specRows.map((row) => (
                    <div key={row.label} className="flex gap-1.5">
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
              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-bold text-slate-800 dark:text-slate-100">Free Included:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {freeList.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Quantity & Cart Buttons */}
            <div className="mt-auto pt-3 space-y-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="h-10 w-10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-l-xl"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-white">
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
                    className="h-10 w-10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-r-xl"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleAdd}
                  className={`flex-1 min-w-[160px] h-10 px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition shadow-sm ${
                    outOfStock
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                      : added
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-[#2d22e0] hover:bg-[#241ab8] text-white'
                  }`}
                >
                  {added ? (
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

              <Link
                to="/cart"
                onClick={onClose}
                className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition"
              >
                View Cart &amp; Checkout →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
