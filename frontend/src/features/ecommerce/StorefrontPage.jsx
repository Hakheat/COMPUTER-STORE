import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Images, ShoppingCart, X } from 'lucide-react';
import { apiClient } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { STORE, PRODUCTS } from './storeData.js';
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

export function StorefrontPage() {
  const { addToCart } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';
  const urlCategoryId = searchParams.get('categoryId') || '';

  const [brand, setBrand] = useState(null);
  const [series, setSeries] = useState(null);
  const [query, setQuery] = useState(urlSearch);
  const [slideIdx, setSlideIdx] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [animateSticky, setAnimateSticky] = useState(false);
  const [tip, setTip] = useState({ visible: false, text: '', left: 0, top: 0 });
  const [addedId, setAddedId] = useState(null);

  const hoverRef = useRef(false);
  const dragStartRef = useRef(0);
  const brandbarRef = useRef(null);
  const subwrapRef = useRef(null);
  const productsRef = useRef(null);
  const tipRef = useRef(null);
  const animTimerRef = useRef(null);

  const { data: apiSlides = [] } = useQuery({
    queryKey: ['public-hero-slides'],
    queryFn: async () => (await apiClient.get('/ecommerce/hero-slides')).data.data || [],
    staleTime: 5 * 60_000,
  });

  const { data: apiCategories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await apiClient.get('/ecommerce/categories')).data.data || [],
    staleTime: 60_000,
  });

  const { data: apiBrands = [] } = useQuery({
    queryKey: ['public-brands'],
    queryFn: async () => (await apiClient.get('/ecommerce/brands')).data.data || [],
    staleTime: 60_000,
  });

  const { data: apiCatalog = [] } = useQuery({
    queryKey: ['public-catalog'],
    queryFn: async () => (await apiClient.get('/ecommerce/catalog', { params: { limit: 200 } })).data.data || [],
    staleTime: 30_000,
  });

  const activeBrands = useMemo(
    () => (apiBrands || []).filter((b) => b.status !== 'inactive'),
    [apiBrands]
  );

  const brandNames = useMemo(() => {
    if (activeBrands.length > 0) return activeBrands.map((b) => b.name);
    return STORE.brands;
  }, [activeBrands]);

  const brandById = useMemo(() => {
    const map = new Map();
    activeBrands.forEach((b) => map.set(b.id, b));
    return map;
  }, [activeBrands]);

  const categoryById = useMemo(() => {
    const map = new Map();
    (apiCategories || []).forEach((c) => map.set(c.id, c));
    return map;
  }, [apiCategories]);

  useEffect(() => {
    if (brand && !brandNames.some((b) => b.toLowerCase() === brand.toLowerCase())) {
      setBrand(null);
      setSeries(null);
    }
  }, [brand, brandNames]);

  const slides = useMemo(() => {
    if (apiSlides.length > 0) {
      return apiSlides.map((s) => ({
        title: s.title || 'Banner',
        img: s.imageUrl,
        href: s.linkUrl || '',
      }));
    }
    return STORE.hero;
  }, [apiSlides]);

  useEffect(() => {
    if (slideIdx >= slides.length) setSlideIdx(0);
  }, [slides.length, slideIdx]);

  useEffect(() => {
    setSeries(null);
  }, [urlCategoryId]);

  /* ---------- Sync URL ?search= ---------- */
  useEffect(() => {
    setQuery(urlSearch);
    if (urlSearch) {
      setSeries(null);
      requestAnimationFrame(() => {
        const el = productsRef.current;
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY - ((brandbarRef.current?.offsetHeight || 60) + 90);
          window.scrollTo({ top, behavior: 'smooth' });
        }
      });
    }
  }, [urlSearch]);

  /* ---------- Hero Autoplay ---------- */
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || slides.length < 2 || dragging) return undefined;

    const timer = setInterval(() => {
      if (!hoverRef.current && !document.hidden) {
        setSlideIdx((i) => (i + 1) % slides.length);
      }
    }, STORE.autoplayMs || 5000);

    return () => clearInterval(timer);
  }, [slides.length, dragging]);

  const goSlide = useCallback(
    (n) => setSlideIdx(((n % slides.length) + slides.length) % slides.length),
    [slides.length]
  );

  /* ---------- Sticky Brand & Series Bar Sync ---------- */
  useEffect(() => {
    const syncStick = () => {
      const bb = brandbarRef.current;
      if (!bb) return;
      document.documentElement.style.setProperty('--brand-h', `${bb.offsetHeight}px`);
      const vis = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-vis')) || 0;
      setStuck(bb.getBoundingClientRect().top <= vis + 1);
    };

    const onHdrToggle = () => {
      setAnimateSticky(true);
      clearTimeout(animTimerRef.current);
      animTimerRef.current = setTimeout(() => setAnimateSticky(false), 450);
    };

    const onScroll = () => {
      syncStick();
      setTip((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', syncStick);
    document.documentElement.addEventListener('cc-hdr-toggle', onHdrToggle);
    syncStick();

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', syncStick);
      document.documentElement.removeEventListener('cc-hdr-toggle', onHdrToggle);
      clearTimeout(animTimerRef.current);
    };
  }, [brand, series, query]);

  /* ---------- Filtered Products ---------- */
  const catalogProducts = useMemo(() => {
    if (apiCatalog.length > 0) {
      const tones = ['blue', 'red', 'violet', 'green'];
      return apiCatalog.map((p, i) => {
        const bObj = brandById.get(p.brandId);
        const brandLabel = bObj?.name || '';
        const specsObj = p.specs && typeof p.specs === 'object' ? p.specs : {};
        return {
          id: p.id,
          categoryId: p.categoryId || '',
          subCategory: p.subCategory || '',
          brandId: p.brandId || '',
          brands: brandLabel ? [brandLabel] : [],
          series: Array.isArray(p.tags) ? p.tags : [],
          logo: (brandLabel || 'TECH').toUpperCase(),
          sub: p.condition ? String(p.condition).toUpperCase() : 'NEW',
          name: p.name,
          nameKm: p.nameKm || '',
          model: p.model || p.sku || p.name,
          old: p.originalPrice && p.originalPrice > p.price ? p.originalPrice : null,
          price: p.price,
          badge: p.featured ? 'vip' : 'default',
          tone: tones[i % tones.length],
          images: Array.isArray(p.images) ? p.images.filter(Boolean) : [],
          img: Array.isArray(p.images) && p.images[0] ? p.images[0] : '',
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
            code: p.sku || '',
          },
          free: Array.isArray(specsObj.free) ? specsObj.free : [],
        };
      });
    }
    return PRODUCTS;
  }, [apiCatalog, brandById]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const activeCat = urlCategoryId ? categoryById.get(urlCategoryId) : null;

    return catalogProducts.filter((p) => {
      if (urlCategoryId) {
        if (p.categoryId) {
          if (p.categoryId !== urlCategoryId) return false;
        } else if (activeCat) {
          const catText = `${activeCat.name || ''} ${activeCat.slug || ''}`.toLowerCase();
          const prodText = `${p.name} ${p.sub} ${p.brands.join(' ')}`.toLowerCase();
          if (catText.includes('phone') && !prodText.includes('phone')) return false;
          if (catText.includes('monitor') && !prodText.includes('monitor')) return false;
          if (catText.includes('accessor') && !prodText.includes('accessor')) return false;
        }
      }

      if (q) {
        return [
          p.name,
          p.model,
          p.logo,
          p.sub,
          p.brands.join(' '),
          p.series.join(' '),
          Object.values(p.specs).join(' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      }

      if (brand) {
        const bLower = brand.toLowerCase();
        const matchesBrand =
          p.brands.some((b) => b.toLowerCase() === bLower) ||
          p.name.toLowerCase().includes(bLower) ||
          p.logo.toLowerCase() === bLower;
        if (!matchesBrand) return false;
      }

      if (series) {
        const sLower = series.toLowerCase();
        const matchesSeries =
          (p.subCategory && p.subCategory.toLowerCase() === sLower) ||
          p.series.some((s) => s.toLowerCase() === sLower) ||
          p.name.toLowerCase().includes(sLower) ||
          p.model.toLowerCase().includes(sLower);
        if (!matchesSeries) return false;
      }

      return true;
    });
  }, [catalogProducts, urlCategoryId, categoryById, brand, series, query]);

  const activeSeriesList = useMemo(() => {
    if (!brand || query) return [];
    const matchedBrand = activeBrands.find((b) => b.name.toLowerCase() === brand.toLowerCase());
    if (matchedBrand && Array.isArray(matchedBrand.series) && matchedBrand.series.length > 0) {
      return matchedBrand.series;
    }
    const fallbackKey = Object.keys(STORE.series).find((k) => k.toLowerCase() === brand.toLowerCase());
    return fallbackKey ? STORE.series[fallbackKey] : [];
  }, [brand, query, activeBrands]);

  const activeCategoryName = urlCategoryId ? categoryById.get(urlCategoryId)?.name : '';
  const metaBits = query
    ? [`Results for “${query}”`]
    : [activeCategoryName, brand, series].filter(Boolean);
  const metaText =
    `${filteredProducts.length} product${filteredProducts.length === 1 ? '' : 's'}` +
    (metaBits.length ? `  ·  ${metaBits.join(' › ')}` : '');

  function handleBrandClick(b, e) {
    setQuery('');
    if (urlSearch) {
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      setSearchParams(next);
    }
    setBrand((cur) => (cur === b ? null : b));
    setSeries(null);
    e.currentTarget?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }

  function handleClearFilters() {
    setBrand(null);
    setSeries(null);
    setQuery('');
    if (urlSearch || urlCategoryId) {
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      next.delete('categoryId');
      setSearchParams(next);
    }
  }

  /* ---------- Tooltip Placement (clears sticky header + bars) ---------- */
  function showTooltip(el, text) {
    const r = el.getBoundingClientRect();
    let stickyBottom = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr-vis')) || 0;
    [brandbarRef.current, subwrapRef.current].forEach((bar) => {
      if (!bar) return;
      const br = bar.getBoundingClientRect();
      const topCss = parseFloat(getComputedStyle(bar).top) || 0;
      if (br.top <= topCss + 1) stickyBottom = Math.max(stickyBottom, br.bottom);
    });

    const estW = Math.max(110, text.length * 7.2 + 22);
    const estH = 30;
    let top = r.top - estH - 8;
    if (top < stickyBottom + 6) top = r.bottom + 8;
    const left = Math.min(window.innerWidth - estW - 8, Math.max(8, r.left + r.width / 2 - estW / 2));

    setTip({ visible: true, text, left, top });
  }

  return (
    <div className="cc-store">
      {/* ============ HERO + MARQUEE ============ */}
      <div className="cc-wrap">
        <section
          className="cc-hero"
          id="hero"
          aria-roledescription="carousel"
          aria-label="Promotions"
          tabIndex={0}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') hoverRef.current = true;
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') hoverRef.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') goSlide(slideIdx - 1);
            else if (e.key === 'ArrowRight') goSlide(slideIdx + 1);
          }}
        >
          <div
            className={`cc-hero-track ${dragging ? 'drag' : ''}`}
            style={{
              transform: dragging
                ? `translateX(calc(${-slideIdx * 100}% + ${dragOffset}px))`
                : `translateX(${-slideIdx * 100}%)`,
            }}
            onPointerDown={(e) => {
              if (e.target.closest('button')) return;
              setDragging(true);
              dragStartRef.current = e.clientX;
              setDragOffset(0);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragging) return;
              setDragOffset(e.clientX - dragStartRef.current);
            }}
            onPointerUp={() => {
              if (!dragging) return;
              setDragging(false);
              if (Math.abs(dragOffset) > 60) {
                goSlide(slideIdx + (dragOffset < 0 ? 1 : -1));
              }
              setDragOffset(0);
            }}
            onPointerCancel={() => {
              setDragging(false);
              setDragOffset(0);
            }}
          >
            {slides.map((s, n) => (
              <div
                key={`${s.title}-${n}`}
                className={`cc-slide ${n === slideIdx ? 'on' : ''}`}
                role="group"
                aria-label={`${n + 1} / ${slides.length}`}
              >
                {s.img ? (
                  s.href ? (
                    <a href={s.href} className="w-full h-full block">
                      <img
                        className="cc-s-img"
                        src={s.img}
                        alt={s.title}
                        loading={n ? 'lazy' : undefined}
                      />
                    </a>
                  ) : (
                    <img
                      className="cc-s-img"
                      src={s.img}
                      alt={s.title}
                      loading={n ? 'lazy' : undefined}
                    />
                  )
                ) : (
                  <div className="cc-s-placeholder">
                    <span>{s.title}</span>
                    <small>Recommended size: 1600 × 600 px</small>
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            className="cc-h-arrow prev"
            aria-label="Previous slide"
            onClick={() => goSlide(slideIdx - 1)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>

          <button
            type="button"
            className="cc-h-arrow next"
            aria-label="Next slide"
            onClick={() => goSlide(slideIdx + 1)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>

          <div className="cc-h-dots" role="tablist" aria-label="Slides">
            {slides.map((s, n) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-label={`Slide ${n + 1}`}
                aria-selected={n === slideIdx}
                className={n === slideIdx ? 'on' : ''}
                onClick={() => goSlide(n)}
              />
            ))}
          </div>
        </section>

        {/* Marquee */}
        <div className="cc-marquee" aria-label="Announcement">
          <div className="cc-mq-track">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="cc-mq-group" key={i}>
                <span>{STORE.marquee}</span>
                <span>{STORE.marquee}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ============ BRAND ROW (sticky under header) ============ */}
      <div
        ref={brandbarRef}
        className={`cc-brandbar ${stuck ? 'stuck' : ''} ${animateSticky ? 'tt' : ''}`}
        id="brandbar"
      >
        <div className="cc-wrap">
          <div className="cc-brands" role="group" aria-label="Brands">
            {brandNames.map((b) => (
              <button
                key={b}
                type="button"
                className={`cc-bchip ${b === brand ? 'on' : ''}`}
                aria-pressed={b === brand}
                onClick={(e) => handleBrandClick(b, e)}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ============ SUB-BRAND + PRODUCTS ============ */}
      <div className="cc-wrap">
        {activeSeriesList.length > 0 && (
          <div
            ref={subwrapRef}
            className={`cc-subwrap ${animateSticky ? 'tt' : ''}`}
            id="subwrap"
          >
            <div className="cc-subbar" key={brand}>
              <div className="cc-subs" role="group" aria-label="Series">
                {activeSeriesList.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`cc-spill ${s === series ? 'on' : ''}`}
                    aria-pressed={s === series}
                    onClick={() => setSeries((cur) => (cur === s ? null : s))}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <section className="cc-products" ref={productsRef} aria-label="Products">
          <div className="cc-pmeta">
            <span>{metaText}</span>
            {(urlCategoryId || brand || series || query) && (
              <button type="button" className="cc-pclear" onClick={handleClearFilters}>
                <span className="cc-pclear-ico" aria-hidden="true">
                  <X className="h-3 w-3" />
                </span>
                <span>Clear filters</span>
              </button>
            )}
          </div>

          {filteredProducts.length > 0 ? (
            <div className="cc-pgrid">
              {filteredProducts.map((p, idx) => {
                const specRows = [
                  p.specs?.cpu ? { key: 'cpu', label: 'CPU', value: p.specs.cpu, cls: 'cpu' } : null,
                  p.specs?.ram ? { key: 'ram', label: 'RAM', value: p.specs.ram, bold: true } : null,
                  p.specs?.ssd ? { key: 'ssd', label: 'SSD', value: p.specs.ssd } : null,
                  p.specs?.display ? { key: 'display', label: 'Display', value: p.specs.display } : null,
                  p.specs?.gpu ? { key: 'gpu', label: 'GPU', value: p.specs.gpu } : null,
                  p.specs?.os ? { key: 'os', label: 'OS', value: p.specs.os } : null,
                  p.specs?.extra ? { key: 'extra', label: '', value: p.specs.extra } : null,
                  p.specs?.code ? { key: 'code', label: 'Code', value: p.specs.code } : null,
                ].filter(Boolean);
                const freeList = Array.isArray(p.free) ? p.free.filter(Boolean) : [];
                const hasDescription = Boolean(p.description);
                const hasSpecs = specRows.length > 0 || freeList.length > 0;

                const productNavId = p.id || p.specs?.code || String(idx);
                const openProduct = () => navigate(`/products/${encodeURIComponent(productNavId)}`);

                return (
                <article
                  key={productNavId}
                  className="cc-pc"
                  tabIndex={0}
                  style={{ '--d': idx % 12 }}
                  onClick={openProduct}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openProduct();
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
                      <LaptopSvg tone={p.tone} idKey={p.id || p.specs?.code || idx} />
                    )}
                    {Array.isArray(p.images) && p.images.length > 1 && (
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

                  <h3
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') showTooltip(e.currentTarget, `Model : ${p.model}`);
                    }}
                    onPointerLeave={() => setTip((prev) => ({ ...prev, visible: false }))}
                  >
                    {p.name}
                  </h3>

                  <div className="cc-price">
                    {p.old && p.old > p.price ? <s>{money(p.old)}</s> : null}
                    <b>{money(p.price)}</b>
                  </div>

                  {(hasDescription || hasSpecs) && (
                    <div className="flex-1 space-y-2">
                      {hasDescription && <p className="cc-desc">{p.description}</p>}
                      {hasSpecs && (
                        <ul className="cc-specs">
                          {specRows.map((row) => (
                            <li key={row.key}>
                              {row.label ? `- ${row.label} : ` : '- '}
                              {row.cls ? (
                                <b className={row.cls}>{row.value}</b>
                              ) : row.bold ? (
                                <b>{row.value}</b>
                              ) : (
                                row.value
                              )}
                            </li>
                          ))}
                          {freeList.length > 0 && specRows.length > 0 && (
                            <li className="sep" aria-hidden="true">
                              ------------------------
                            </li>
                          )}
                          {freeList.map((f) => (
                            <li key={f}>- Free : {f}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="cc-pc-actions">
                    <button
                      type="button"
                      className={`cc-btn-cart ${addedId === (p.id || p.specs?.code || idx) ? 'added' : ''}`}
                      disabled={typeof p.availableStock === 'number' && p.availableStock <= 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        const cartKey = p.id || p.specs?.code || idx;
                        addToCart({
                          id: cartKey,
                          name: p.name,
                          price: Number(p.price || 0),
                          img: p.img || (Array.isArray(p.images) ? p.images[0] : '') || '',
                          sku: p.specs?.code || '',
                        });
                        setAddedId(cartKey);
                        setTimeout(() => {
                          setAddedId((cur) => (cur === cartKey ? null : cur));
                        }, 1400);
                      }}
                    >
                      {addedId === (p.id || p.specs?.code || idx) ? (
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
          ) : (
            <div className="cc-pempty">
              <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <rect x="3" y="5" width="18" height="12" rx="2" />
                <path d="M2 20h20" />
                <path d="M9 9l6 4M15 9l-6 4" />
              </svg>
              <b>No products found</b>
              <span>Try another brand, series or keyword.</span>
            </div>
          )}
        </section>
      </div>

      {tip.visible && (
        <div
          ref={tipRef}
          className="cc-tip"
          role="tooltip"
          style={{ left: tip.left, top: tip.top }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
