import React, { useState } from 'react';
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShoppingCart,
  ShieldCheck,
  Sun,
  Moon,
  Languages,
  Search,
  Phone,
} from 'lucide-react';
import { apiClient } from '../services/api/client.js';
import { useApp } from '../contexts/AppContext.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { FloatingSocialBar } from '../components/ui/FloatingSocialBar.jsx';

export function StoreLayout() {
  const { t, lang, setLang, dark, setDark, cart } = useApp();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const activeCategory = searchParams.get('categoryId') || '';
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const { data: categories = [] } = useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => (await apiClient.get('/ecommerce/categories')).data.data,
    staleTime: 60_000,
  });

  function handleSearchSubmit(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchInput.trim()) params.set('search', searchInput.trim());
    if (activeCategory) params.set('categoryId', activeCategory);
    navigate(`/?${params.toString()}`);
  }

  function handleCategoryClick(catId) {
    const params = new URLSearchParams();
    if (searchInput.trim()) params.set('search', searchInput.trim());
    if (catId) params.set('categoryId', catId);
    navigate(`/?${params.toString()}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Two-tier CC COMPUTER-style Header */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 shadow-sm">
        {/* Top Row: Logo | Search Pill | Social + Phone + Utility */}
        <div className="w-full px-4 sm:px-6 lg:px-10 h-20 flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <div className="h-11 w-11 rounded-full border-2 border-blue-700 dark:border-blue-500 bg-white dark:bg-slate-800 flex items-center justify-center shadow-sm">
              <span className="text-lg font-extrabold bg-gradient-to-br from-blue-600 to-amber-500 bg-clip-text text-transparent">
                E
              </span>
            </div>
            <div className="leading-tight">
              <p className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white uppercase">
                {t.appName}
              </p>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Laptop &amp; PC Store, Phnom Penh
              </p>
            </div>
          </Link>

          {/* Center Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-xl mx-4 relative">
            <Search className="h-4 w-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search laptops, PCs, parts..."
              className="w-full rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </form>

          {/* Right Social + Orange Phone Pill + Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Compact monochrome social icons */}
            <div className="hidden xl:flex items-center gap-2.5 text-slate-700 dark:text-slate-300 pr-1">
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="hover:text-blue-600 transition">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22h3.4z" /></svg>
              </a>
              <a href="https://t.me/computer01_bot" target="_blank" rel="noopener noreferrer" aria-label="Telegram" className="hover:text-sky-500 transition">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M21.9 4.6a1 1 0 0 0-1.1-.2L2.9 11.3a1 1 0 0 0 .1 1.9l4.5 1.4 1.7 5.3a.8.8 0 0 0 1.3.3l2.6-2.5 4.4 3.2a1 1 0 0 0 1.6-.6l3-14.6a1 1 0 0 0-.2-1.1zm-4.4 3.3-7.6 6.8-.3 3.2-1.1-3.4 9-6.6z" /></svg>
              </a>
              <a href="https://wa.me/85515646581" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="hover:text-emerald-500 transition">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.1-1.8-.1a16 16 0 0 1-1.6-.6c-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6-.1.2-.2.3-.3.4l-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.3.1.5.1.6-.1l.9-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.4.1.2.1.9-.1 1.5z" /></svg>
              </a>
              <a href="https://weixin.qq.com" target="_blank" rel="noopener noreferrer" aria-label="WeChat" className="hover:text-green-600 transition">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M9.5 4C5.4 4 2 6.8 2 10.2c0 1.9 1 3.6 2.7 4.8L4 17.5l2.8-1.4c.8.2 1.7.4 2.7.4h.5a5.2 5.2 0 0 1-.2-1.5c0-3.2 3-5.8 6.7-5.8h.4C16.1 6.2 13.1 4 9.5 4zm-2.3 5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm4.6 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM22 15c0-2.8-2.6-5-5.8-5s-5.8 2.2-5.8 5 2.6 5 5.8 5c.7 0 1.4-.1 2-.3l2.2 1.1-.6-2A4.8 4.8 0 0 0 22 15zm-7.5-.7a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6zm3.5 0a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6z" /></svg>
              </a>
            </div>

            {/* Orange Phone Pill */}
            <a
              href="tel:+85515646581"
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 text-xs font-bold shadow-sm transition"
            >
              <Phone className="h-3.5 w-3.5" />
              015 646 581
            </a>

            <button
              onClick={() => setLang(lang === 'en' ? 'km' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              title="Switch language"
            >
              <Languages className="h-3.5 w-3.5 text-amber-500" />
              <span>{lang === 'en' ? 'ខ្មែរ' : 'EN'}</span>
            </button>

            <button
              onClick={() => setDark(!dark)}
              className="p-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/cart"
              className="relative inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
              aria-label="Cart"
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] text-white leading-none">
                  {cartCount}
                </span>
              )}
            </Link>

            <Link
              to={isAuthenticated ? '/admin' : '/login'}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-semibold transition"
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden sm:inline">{isAuthenticated ? t.dashboard : t.login}</span>
            </Link>
          </div>
        </div>

        {/* Bottom Category Navigation Bar */}
        <nav className="w-full px-4 sm:px-6 lg:px-10 h-12 flex items-center justify-start md:justify-center gap-6 overflow-x-auto border-b border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleCategoryClick('')}
            className={`shrink-0 h-full inline-flex items-center text-xs font-bold uppercase tracking-wide border-b-2 transition ${
              activeCategory === ''
                ? 'border-amber-400 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-700 dark:text-slate-300 hover:text-blue-600'
            }`}
          >
            All Products
          </button>

          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                className={`shrink-0 h-full inline-flex items-center text-xs font-bold uppercase tracking-wide border-b-2 transition ${
                  isActive
                    ? 'border-amber-400 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-700 dark:text-slate-300 hover:text-blue-600'
                }`}
              >
                {lang === 'km' && cat.nameKm ? cat.nameKm : cat.name}
              </button>
            );
          })}

          <a
            href="https://t.me/computer01_bot"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 h-full inline-flex items-center text-xs font-bold uppercase tracking-wide border-b-2 border-transparent text-slate-700 dark:text-slate-300 hover:text-blue-600 transition"
          >
            Contact Us
          </a>
        </nav>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-6 text-center text-xs text-slate-500">
        {t.appName} · Phnom Penh, Cambodia (Asia/Phnom_Penh) · USD &amp; KHR
      </footer>
      <FloatingSocialBar />
    </div>
  );
}
