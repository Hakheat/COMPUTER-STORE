import React, { createContext, useContext, useEffect, useState } from 'react';
import { en } from '../locales/en/messages.js';
import { km } from '../locales/km/messages.js';

const AppContext = createContext(null);
const KHR_RATE = Number(import.meta.env.VITE_KHR_EXCHANGE_RATE || 4100);

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('ep_lang') || 'en');
  const [currency, setCurrency] = useState('USD');
  const [dark, setDark] = useState(() => localStorage.getItem('ep_theme') === 'dark');
  const [adminTheme, setAdminThemeState] = useState(() => {
    try {
      const saved = localStorage.getItem('ep_admin_theme');
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === 'object'
        ? {
            headerBg: parsed.headerBg || '',
            headerText: parsed.headerText || '',
            sidebarBg: parsed.sidebarBg || '',
            sidebarText: parsed.sidebarText || '',
          }
        : { headerBg: '', headerText: '', sidebarBg: '', sidebarText: '' };
    } catch {
      return { headerBg: '', headerText: '', sidebarBg: '', sidebarText: '' };
    }
  });
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('ep_cart');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('ep_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem('ep_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('ep_currency', currency);
  }, [currency]);

  useEffect(() => {
    try {
      localStorage.setItem('ep_cart', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('ep_admin_theme', JSON.stringify(adminTheme));
    } catch {
      // Ignore storage quota errors
    }
  }, [adminTheme]);

  function setAdminTheme(patch) {
    setAdminThemeState((prev) => ({ ...prev, ...patch }));
  }

  function resetAdminTheme() {
    setAdminThemeState({ headerBg: '', headerText: '', sidebarBg: '', sidebarText: '' });
  }

  const t = lang === 'km' ? km : en;

  function formatMoney(usdAmount) {
    const val = Number(usdAmount || 0);
    if (currency === 'KHR') {
      return `${Math.round(val * KHR_RATE).toLocaleString()} ៛`;
    }
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function addToCart(product, quantity = 1) {
    const qty = Math.max(1, Number(quantity) || 1);
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + qty } : i));
      }
      return [...prev, { ...product, quantity: qty }];
    });
  }

  function updateCartQuantity(productId, quantity) {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.id === productId ? { ...i, quantity: qty } : i)));
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((i) => i.id !== productId));
  }

  function clearCart() {
    setCart([]);
  }

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        currency,
        setCurrency,
        dark,
        setDark,
        adminTheme,
        setAdminTheme,
        resetAdminTheme,
        t,
        formatMoney,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
