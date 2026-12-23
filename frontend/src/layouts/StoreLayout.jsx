import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart, Sun, Moon, X } from 'lucide-react';
import { apiClient } from '../services/api/client.js';
import { useApp } from '../contexts/AppContext.jsx';
import { FloatingSocialBar } from '../components/ui/FloatingSocialBar.jsx';
import '../styles/store-header.css';

const FALLBACK_SUGGESTIONS = [
  'Laptop Dell',
  'Laptop HP',
  'Laptop Lenovo ThinkPad',
  'MacBook Air M3',
  'Gaming Laptop RTX 4060',
  'Desktop PC Core i5',
  'Desktop PC Ryzen 7',
  'SSD NVMe 1TB',
  'RAM DDR5 16GB',
  'Graphics Card RTX 4070',
  'Monitor 27" 144Hz',
  'Mechanical Keyboard',
  'Wi-Fi 6 Router',
  'Bluetooth Speaker',
  'Laser Printer',
  'Second Hand Laptop',
];

function highlightMatch(text, query) {
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export function StoreLayout() {
  const { lang, dark, setDark, cart } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const activeCategory = searchParams.get('categoryId') || '';
  const isProductDetail = location.pathname.startsWith('/products/');

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [scrolled, setScrolled] = useState(false);
  const [hdrHidden, setHdrHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sugOpen, setSugOpen] = useState(false);
  const [sugIndex, setSugIndex] = useState(-1);

  const hdrRef = useRef(null);
  const lastYRef = useRef(typeof window !== 'undefined' ? window.scrollY : 0);
  const formRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const inkRef = useRef(null);
  const inkTimerRef = useRef(null);
  const itemRefs = useRef({});

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const lastTrackedRef = useRef({ path: '', at: 0 });

  useEffect(() => {
    const fullPath = `${location.pathname}${location.search}`;
    const now = Date.now();
    // Deduplicate rapid duplicate mounts (e.g. React StrictMode)
    if (lastTrackedRef.current.path === fullPath && now - lastTrackedRef.current.at < 2000) {
      return;
    }
    lastTrackedRef.current = { path: fullPath, at: now };

    let visitorId = '';
    try {
      visitorId = localStorage.getItem('ep_vid') || '';
      if (!visitorId) {
        visitorId =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem('ep_vid', visitorId);
      }
    } catch {
      visitorId = '';
    }

    apiClient.post('/ecommerce/track-view', { visitorId, path: fullPath }).catch(() => null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await apiClient.get('/ecommerce/categories')).data.data,
    staleTime: 5 * 60_000,
  });

  const { data: products = [] } = useQuery({
    queryKey: ['public-products-suggest'],
    queryFn: async () => (await apiClient.get('/ecommerce/products')).data.data,
    staleTime: 5 * 60_000,
  });

  const { data: branding } = useQuery({
    queryKey: ['public-branding'],
    queryFn: async () => (await apiClient.get('/ecommerce/branding')).data.data,
    staleTime: 5 * 60_000,
  });

  const siteName = branding?.siteName || 'COMPUTER STORE';
  const siteSubtitle = branding?.subtitle ?? 'Laptop & PC Store, Phnom Penh';
  const siteLogoUrl = branding?.logoUrl || '';
  const siteFooter = branding?.footerText || 'COMPUTER STORE · Phnom Penh, Cambodia (Asia/Phnom_Penh) · USD & KHR';

  useEffect(() => {
    document.title = siteSubtitle ? `${siteName} – ${siteSubtitle}` : siteName;
  }, [siteName, siteSubtitle]);

  const navItems = useMemo(() => {
    const activeCats = (categories || []).filter((cat) => cat.status !== 'inactive');
    const items = [
      { key: 'all', id: '', label: lang === 'km' ? 'ផលិតផលទាំងអស់' : 'All Products', type: 'category' },
      ...activeCats.map((cat) => ({
        key: cat.id,
        id: cat.id,
        label: lang === 'km' && cat.nameKm ? cat.nameKm : cat.name,
        type: 'category',
      })),
      { key: 'contact', id: '__contact__', label: lang === 'km' ? 'ទំនាក់ទំនង' : 'Contact Us', type: 'route', to: '/contact' },
    ];
    return items;
  }, [categories, lang]);

  const suggestions = useMemo(() => {
    const pool = [
      ...new Set([
        ...products.map((p) => p.name).filter(Boolean),
        ...FALLBACK_SUGGESTIONS,
      ]),
    ];
    const v = searchInput.trim().toLowerCase();
    return (v ? pool.filter((s) => s.toLowerCase().includes(v)) : pool.slice(0, 6)).slice(0, 6);
  }, [products, searchInput]);

  /* ---------- Smart sticky header (stable height, hides smoothly on scroll down) ---------- */
  useEffect(() => {
    const HIDE_AFTER = 260;
    let currentHidden = false;
    let lastVis = -1;
    let ticking = false;

    const syncHdrVis = (hidden) => {
      const hdrEl = hdrRef.current;
      const vis = hidden || !hdrEl ? 0 : Math.round(hdrEl.offsetHeight);
      if (vis !== lastVis) {
        lastVis = vis;
        document.documentElement.style.setProperty('--hdr-vis', `${vis}px`);
      }
    };

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const dy = y - lastYRef.current;
      setScrolled((prev) => (prev === (y > 8) ? prev : y > 8));

      const activeTag = document.activeElement?.tagName || '';
      const busy = menuOpen || (hdrRef.current?.contains(document.activeElement) && /INPUT/i.test(activeTag));

      let nextHidden = currentHidden;
      if (y <= HIDE_AFTER || busy) nextHidden = false;
      else if (dy > 10) nextHidden = true;
      else if (dy < -10) nextHidden = false;

      if (Math.abs(dy) > 10) lastYRef.current = y;
      if (nextHidden !== currentHidden) {
        currentHidden = nextHidden;
        setHdrHidden(nextHidden);
        document.documentElement.dispatchEvent(new CustomEvent('cc-hdr-toggle'));
      }
      syncHdrVis(nextHidden);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    const onResize = () => syncHdrVis(currentHidden);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    let ro;
    if (window.ResizeObserver && hdrRef.current) {
      ro = new ResizeObserver(() => syncHdrVis(currentHidden));
      ro.observe(hdrRef.current);
    }
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (ro) ro.disconnect();
    };
  }, [menuOpen]);

  /* ---------- Lock body scroll & ESC close for mobile drawer ---------- */
  useEffect(() => {
    if (!menuOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  /* ---------- Global "/" shortcut to focus search ---------- */
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName || '';
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /* ---------- Close suggestions on outside click ---------- */
  useEffect(() => {
    const onPointerDown = (e) => {
      if (formRef.current && !formRef.current.contains(e.target)) {
        setSugOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  /* ---------- Close mobile menu on desktop resize ---------- */
  useEffect(() => {
    const onResize = () => {
      if (!window.matchMedia('(max-width:980px)').matches) {
        setMenuOpen(false);
      }
      moveInk(getActiveKey(), false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, location.pathname]);

  function getActiveKey() {
    if (location.pathname === '/contact') return 'contact';
    if (!activeCategory) return 'all';
    return activeCategory;
  }

  function moveInk(key, animate = true) {
    const ink = inkRef.current;
    const el = itemRefs.current[key];
    if (!ink || !el || window.matchMedia('(max-width:980px)').matches) return;
    if (!animate) ink.style.transition = 'none';
    ink.classList.remove('hide');
    ink.style.width = `${el.offsetWidth}px`;
    ink.style.transform = `translateX(${el.offsetLeft}px)`;
    if (!animate) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (inkRef.current) inkRef.current.style.transition = '';
        })
      );
    }
  }

  useEffect(() => {
    moveInk(getActiveKey(), false);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => moveInk(getActiveKey(), false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCategory, location.pathname, navItems.length]);

  function submitSearch(value) {
    const q = (value ?? searchInput).trim();
    setSugOpen(false);
    setSugIndex(-1);
    const params = new URLSearchParams();
    if (q) params.set('search', q);
    if (activeCategory) params.set('categoryId', activeCategory);
    navigate(`/?${params.toString()}`);
  }

  function handleCategoryClick(catId) {
    setMenuOpen(false);
    const params = new URLSearchParams();
    if (searchInput.trim()) params.set('search', searchInput.trim());
    if (catId) params.set('categoryId', catId);
    navigate(`/?${params.toString()}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950">
      <header
        ref={hdrRef}
        className={`cc-header ${scrolled ? 'scrolled' : ''} ${hdrHidden && !isProductDetail ? 'hide' : ''} ${menuOpen ? 'menu-open' : ''}`}
        id="hdr"
      >
        {/* ============ TOP BAR ============ */}
        <div className={`cc-top ${isProductDetail ? 'border-b border-slate-200/80 dark:border-slate-800' : ''}`}>
          <div className="cc-wrap">
            {/* Brand */}
            <Link className="cc-brand" to="/" aria-label={`${siteName} home`}>
              {siteLogoUrl ? (
                <img
                  src={siteLogoUrl}
                  alt={siteName}
                  className="cc-logo rounded-full object-cover border border-[#27358f]/30"
                />
              ) : (
                <svg className="cc-logo" viewBox="0 0 48 48" aria-hidden="true">
                  <defs>
                    <linearGradient id="csLogoBg" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#1d4ed8" />
                      <stop offset="55%" stopColor="#2d22e0" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                    <linearGradient id="csLogoAccent" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fde047" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#csLogoBg)" />
                  <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="13.25" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5" />
                  <rect x="11" y="13" width="26" height="17" rx="3" fill="none" stroke="#fff" strokeWidth="2.6" />
                  <path d="M16 21.5h5M24 19l4 2.5-4 2.5" fill="none" stroke="url(#csLogoAccent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M8.5 34.5h31l-2.6 2.8H11.1z" fill="#fff" />
                  <circle cx="35.5" cy="12" r="3" fill="url(#csLogoAccent)" />
                </svg>
              )}
              <span className="cc-brand-text">
                <b>{siteName}</b>
              </span>
            </Link>

            {/* Search */}
            <form
              className="cc-search"
              ref={formRef}
              role="search"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault();
                submitSearch();
              }}
            >
              <svg
                className="cc-s-ico"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.6-3.6" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                name="q"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSugIndex(-1);
                  setSugOpen(true);
                }}
                onFocus={() => setSugOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (!sugOpen) setSugOpen(true);
                    if (suggestions.length) setSugIndex((i) => (i + 1) % suggestions.length);
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (suggestions.length) setSugIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
                  } else if (e.key === 'Escape') {
                    setSugOpen(false);
                    inputRef.current?.blur();
                  } else if (e.key === 'Enter' && sugIndex >= 0 && suggestions[sugIndex]) {
                    e.preventDefault();
                    const picked = suggestions[sugIndex];
                    setSearchInput(picked);
                    submitSearch(picked);
                  }
                }}
                placeholder="Search laptops, PCs, parts..."
                aria-label="Search products"
                aria-autocomplete="list"
                aria-controls="cc-sug"
              />
              <kbd className="cc-s-key" aria-hidden="true">/</kbd>

              {sugOpen && suggestions.length > 0 && (
                <ul className="cc-sug" id="cc-sug" role="listbox">
                  {suggestions.map((s, i) => (
                    <li
                      key={s}
                      role="option"
                      aria-selected={i === sugIndex}
                      className={i === sugIndex ? 'on' : ''}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setSearchInput(s);
                        submitSearch(s);
                      }}
                      onPointerMove={() => setSugIndex(i)}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                      >
                        <circle cx="11" cy="11" r="7" />
                        <path d="M20 20l-3.6-3.6" />
                      </svg>
                      <span>{highlightMatch(s, searchInput.trim())}</span>
                    </li>
                  ))}
                </ul>
              )}
            </form>

            {/* Quick Actions */}
            <div className="cc-actions">
              <Link
                to="/cart"
                className="cc-soc cc-util relative"
                aria-label="Cart"
                title="Cart"
              >
                <ShoppingCart className="h-[18px] w-[18px]" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 rounded-full bg-[#2d22e0] px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                    {cartCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setDark(!dark)}
                className="cc-soc cc-util cc-social-hide"
                aria-label="Toggle theme"
                title="Toggle theme"
              >
                {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
              </button>

              {!isProductDetail && (
                <button
                  type="button"
                  className="cc-burger"
                  aria-label="Menu"
                  aria-expanded={menuOpen}
                  aria-controls="cc-menu"
                  onClick={() => setMenuOpen((o) => !o)}
                >
                  <i />
                  <i />
                  <i />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ============ NAV (hidden on product detail page) ============ */}
        {!isProductDetail && (
          <>
            <div
              className={`cc-nav-backdrop ${menuOpen ? 'open' : ''}`}
              aria-hidden="true"
              onClick={() => setMenuOpen(false)}
            />
            <nav className="cc-nav" aria-label="Main">
              <div className="cc-drawer-head">
                <b>{lang === 'km' ? 'ម៉ឺនុយ' : 'Menu'}</b>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="cc-drawer-close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="cc-wrap">
                <ul
                  className="cc-menu"
                  id="cc-menu"
                  ref={menuRef}
                  onPointerLeave={() => {
                    inkTimerRef.current = setTimeout(() => moveInk(getActiveKey()), 120);
                  }}
                  onBlur={() => {
                    inkTimerRef.current = setTimeout(() => moveInk(getActiveKey()), 120);
                  }}
                >
                  {navItems.map((item, idx) => {
                    const isActive = getActiveKey() === item.key;
                    const itemStyle = { '--i': idx };
                    if (item.type === 'route') {
                      return (
                        <li key={item.key} style={itemStyle}>
                          <Link
                            ref={(el) => {
                              if (el) itemRefs.current[item.key] = el;
                            }}
                            to={item.to}
                            className={isActive ? 'active' : ''}
                            aria-current={isActive ? 'page' : undefined}
                            onPointerEnter={() => {
                              clearTimeout(inkTimerRef.current);
                              moveInk(item.key);
                            }}
                            onFocus={() => moveInk(item.key)}
                            onClick={() => setMenuOpen(false)}
                          >
                            {item.label}
                          </Link>
                        </li>
                      );
                    }

                    if (item.type === 'link') {
                      return (
                        <li key={item.key} style={itemStyle}>
                          <a
                            ref={(el) => {
                              if (el) itemRefs.current[item.key] = el;
                            }}
                            href={item.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            onPointerEnter={() => {
                              clearTimeout(inkTimerRef.current);
                              moveInk(item.key);
                            }}
                            onFocus={() => moveInk(item.key)}
                            onClick={() => setMenuOpen(false)}
                          >
                            {item.label}
                          </a>
                        </li>
                      );
                    }

                    return (
                      <li key={item.key} style={itemStyle}>
                        <button
                          type="button"
                          ref={(el) => {
                            if (el) itemRefs.current[item.key] = el;
                          }}
                          className={isActive ? 'active' : ''}
                          aria-current={isActive ? 'page' : undefined}
                          onPointerEnter={() => {
                            clearTimeout(inkTimerRef.current);
                            moveInk(item.key);
                          }}
                          onFocus={() => moveInk(item.key)}
                          onClick={() => handleCategoryClick(item.id)}
                        >
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                  <li className="cc-ink hide" ref={inkRef} aria-hidden="true" />
                </ul>
              </div>
            </nav>
          </>
        )}
      </header>

      <main className="flex-1 w-full">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-center text-xs text-slate-500">
        {siteFooter}
      </footer>
      <FloatingSocialBar />
    </div>
  );
}
