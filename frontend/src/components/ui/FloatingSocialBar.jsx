import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronUp, MessageCircle, Phone, Globe, X } from 'lucide-react';
import { apiClient } from '../../services/api/client.js';

const DEFAULT_LINKS = [
  { id: 'def_fb', platform: 'facebook', label: 'Facebook', url: 'https://facebook.com' },
  { id: 'def_tg', platform: 'telegram', label: 'Telegram', url: 'https://t.me/computer01_bot' },
  { id: 'def_wa', platform: 'whatsapp', label: 'WhatsApp', url: 'https://wa.me/85523888999' },
  { id: 'def_wc', platform: 'wechat', label: 'WeChat', url: 'https://weixin.qq.com' },
];

export const SOCIAL_META = {
  facebook: {
    name: 'Facebook',
    bg: 'bg-[#1877F2]',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22h3.4z" />
      </svg>
    ),
  },
  telegram: {
    name: 'Telegram',
    bg: 'bg-[#26A5E4]',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current -ml-0.5">
        <path d="M21.9 4.6a1 1 0 0 0-1.1-.2L2.9 11.3a1 1 0 0 0 .1 1.9l4.5 1.4 1.7 5.3a.8.8 0 0 0 1.3.3l2.6-2.5 4.4 3.2a1 1 0 0 0 1.6-.6l3-14.6a1 1 0 0 0-.2-1.1zm-4.4 3.3-7.6 6.8-.3 3.2-1.1-3.4 9-6.6z" />
      </svg>
    ),
  },
  whatsapp: {
    name: 'WhatsApp',
    bg: 'bg-[#25D366]',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.1-1.8-.1a16 16 0 0 1-1.6-.6c-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6-.1.2-.2.3-.3.4l-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.3.1.5.1.6-.1l.9-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.4.1.2.1.9-.1 1.5z" />
      </svg>
    ),
  },
  wechat: {
    name: 'WeChat',
    bg: 'bg-[#2DC100]',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M9.5 4C5.4 4 2 6.8 2 10.2c0 1.9 1 3.6 2.7 4.8L4 17.5l2.8-1.4c.8.2 1.7.4 2.7.4h.5a5.2 5.2 0 0 1-.2-1.5c0-3.2 3-5.8 6.7-5.8h.4C16.1 6.2 13.1 4 9.5 4zm-2.3 5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm4.6 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM22 15c0-2.8-2.6-5-5.8-5s-5.8 2.2-5.8 5 2.6 5 5.8 5c.7 0 1.4-.1 2-.3l2.2 1.1-.6-2A4.8 4.8 0 0 0 22 15zm-7.5-.7a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6zm3.5 0a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6z" />
      </svg>
    ),
  },
  tiktok: {
    name: 'TikTok',
    bg: 'bg-slate-900',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
      </svg>
    ),
  },
  instagram: {
    name: 'Instagram',
    bg: 'bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2">
        <rect x="2" y="2" width="20" height="20" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  youtube: {
    name: 'YouTube',
    bg: 'bg-[#FF0000]',
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
      </svg>
    ),
  },
  phone: {
    name: 'Phone',
    bg: 'bg-[#f25a1b]',
    icon: <Phone className="h-5 w-5" />,
  },
  website: {
    name: 'Website',
    bg: 'bg-blue-600',
    icon: <Globe className="h-5 w-5" />,
  },
};

export function FloatingSocialBar() {
  const [open, setOpen] = useState(false);

  const { data: apiLinks = [] } = useQuery({
    queryKey: ['public-social-links'],
    queryFn: async () => (await apiClient.get('/ecommerce/social-links')).data.data || [],
    staleTime: 60_000,
  });

  const links = apiLinks.length > 0 ? apiLinks : DEFAULT_LINKS;

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="fixed right-3 bottom-4 z-40 flex flex-col items-center gap-1.5">
      {/* Collapsible Social Links */}
      <div
        className={`flex flex-col items-center gap-1.5 transition-all duration-200 origin-bottom ${
          open
            ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 scale-90 translate-y-2 pointer-events-none h-0 overflow-hidden'
        }`}
        aria-hidden={!open}
      >
        {links.map((item) => {
          const meta = SOCIAL_META[item.platform] || SOCIAL_META.website;
          const isTel = String(item.url || '').startsWith('tel:');
          return (
            <a
              key={item.id}
              href={item.url}
              target={isTel ? undefined : '_blank'}
              rel={isTel ? undefined : 'noopener noreferrer'}
              title={item.label || meta.name}
              aria-label={item.label || meta.name}
              tabIndex={open ? 0 : -1}
              className={`h-9 w-9 rounded-full ${meta.bg} text-white shadow-md flex items-center justify-center transition-transform duration-150 hover:scale-110 active:scale-95 [&_svg]:h-4 [&_svg]:w-4`}
            >
              {meta.icon}
            </a>
          );
        })}
      </div>

      {/* Toggle Open / Close Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={open ? 'Hide contact links' : 'Show contact links'}
        aria-label={open ? 'Hide contact links' : 'Show contact links'}
        aria-expanded={open}
        className={`h-9 w-9 rounded-full text-white shadow-md flex items-center justify-center transition-all duration-150 hover:scale-110 active:scale-95 ${
          open ? 'bg-slate-700 dark:bg-slate-600' : 'bg-[#2d22e0] hover:bg-[#241ab8]'
        }`}
      >
        {open ? <X className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
      </button>

      {/* Scroll to Top */}
      <button
        type="button"
        onClick={scrollToTop}
        title="Back to top"
        aria-label="Scroll to top"
        className="h-9 w-9 rounded-full bg-slate-900 dark:bg-slate-800 border border-slate-700/60 text-white shadow-md flex items-center justify-center transition-transform duration-150 hover:scale-110 active:scale-95"
      >
        <ChevronUp className="h-4 w-4" />
      </button>
    </div>
  );
}
