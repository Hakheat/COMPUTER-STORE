import React, { createContext, useContext, useEffect, useState } from 'react';
import { en } from '../locales/en/messages.js';
import { km } from '../locales/km/messages.js';

const AppContext = createContext(null);
const KHR_RATE = Number(import.meta.env.VITE_KHR_EXCHANGE_RATE || 4100);

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('ep_lang') || 'en');
  const [currency, setCurrency] = useState(() => localStorage.getItem('ep_currency') || 'USD');
  const [dark, setDark] = useState(() => localStorage.getItem('ep_theme') === 'dark');
  const [cart, setCart] = useState([]);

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

  const t = lang === 'km' ? km : en;

  function formatMoney(usdAmount) {
    const val = Number(usdAmount || 0);
    if (currency === 'KHR') {
      return `${Math.round(val * KHR_RATE).toLocaleString()} ៛`;
    }
    return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function addToCart(product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((i) => i.id !== productId));
  }

  function clearCart() {
    setCart([]);
  }

  return (
    <AppContext.Provider
      value={{ lang, setLang, currency, setCurrency, dark, setDark, t, formatMoney, cart, addToCart, removeFromCart, clearCart }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
