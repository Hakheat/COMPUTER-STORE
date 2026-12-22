import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Phone, Mail, Clock, ArrowUpRight, MessageCircle, Navigation } from 'lucide-react';
import { apiClient } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { SOCIAL_META } from '../../components/ui/FloatingSocialBar.jsx';
import '../../styles/contact-page.css';

const DEFAULT_CONTACT_LINKS = [
  { id: 'def_fb', platform: 'facebook', label: 'Facebook', url: 'https://facebook.com' },
  { id: 'def_tg', platform: 'telegram', label: 'Telegram', url: 'https://t.me/computer01_bot' },
  { id: 'def_wa', platform: 'whatsapp', label: 'WhatsApp', url: 'https://wa.me/85523888999' },
  { id: 'def_wc', platform: 'wechat', label: 'WeChat', url: 'https://weixin.qq.com' },
];

const DEFAULT_STORE_INFO = {
  phone: '+855 23 888 999',
  email: 'support@computerstore.kh',
  addressEn: 'Phnom Penh, Cambodia',
  addressKm: 'រាជធានីភ្នំពេញ, កម្ពុជា',
  hoursEn: 'Mon – Sun · 8:00 AM – 8:00 PM',
  hoursKm: 'ច័ន្ទ – អាទិត្យ · 8:00 – 20:00',
  mapQuery: 'Phnom Penh, Cambodia',
  mapEmbedUrl: '',
};

export function ContactPage() {
  const { lang } = useApp();
  const isKm = lang === 'km';

  const { data: branding } = useQuery({
    queryKey: ['public-branding'],
    queryFn: async () => (await apiClient.get('/ecommerce/branding')).data.data,
    staleTime: 60_000,
  });

  const { data: apiLinks = [] } = useQuery({
    queryKey: ['public-social-links'],
    queryFn: async () => (await apiClient.get('/ecommerce/social-links')).data.data || [],
    staleTime: 60_000,
  });

  const { data: apiContact } = useQuery({
    queryKey: ['public-contact'],
    queryFn: async () => (await apiClient.get('/ecommerce/contact')).data.data,
    staleTime: 60_000,
  });

  const siteName = branding?.siteName || 'COMPUTER STORE';
  const socialLinks = apiLinks.length > 0 ? apiLinks : DEFAULT_CONTACT_LINKS;
  const contact = { ...DEFAULT_STORE_INFO, ...(apiContact || {}) };
  const phoneHref = `tel:${String(contact.phone || '').replace(/[^\d+]/g, '')}`;
  const encodedMapQuery = encodeURIComponent(contact.mapQuery || 'Phnom Penh, Cambodia');
  const customEmbed = String(contact.mapEmbedUrl || '').trim();
  const mapEmbedUrl = customEmbed.startsWith('https://')
    ? customEmbed
    : `https://www.google.com/maps?q=${encodedMapQuery}&z=15&output=embed`;
  const mapOpenUrl = `https://www.google.com/maps/search/?api=1&query=${encodedMapQuery}`;

  return (
    <div className="min-h-[calc(100vh-140px)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Compact Hero Banner with Animated Square-Tile Grid */}
        <div className="contact-hero-grid contact-reveal rounded-2xl text-white px-6 py-5 sm:px-8 sm:py-6 shadow-md">
          <span
            className="contact-hero-orb -top-10 right-16 h-40 w-40 bg-sky-300"
            aria-hidden="true"
          />
          <span
            className="contact-hero-orb -bottom-12 right-44 h-36 w-36 bg-amber-300"
            style={{ animationDelay: '-4s' }}
            aria-hidden="true"
          />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
                <MessageCircle className="h-3 w-3" />
                {isKm ? 'ទំនាក់ទំនង' : 'Contact Us'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {siteName}
              </h1>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Direct Info + Social Channels */}
          <div className="lg:col-span-5 space-y-6">
            {/* Store Contact Info */}
            <div className="contact-reveal contact-reveal-delay-1 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-5 shadow-sm transition-all duration-300 hover:shadow-md">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                {isKm ? 'ព័ត៌មានហាង' : 'Store Info'}
              </h2>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                <a
                  href={phoneHref}
                  className="flex items-center gap-3 py-2.5 group transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                >
                  <span className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                    <Phone className="h-4 w-4" />
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {contact.phone}
                  </span>
                </a>

                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-3 py-2.5 group transition-colors"
                >
                  <span className="h-9 w-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                    <Mail className="h-4 w-4" />
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                    {contact.email}
                  </span>
                </a>

                <div className="flex items-center gap-3 py-2.5">
                  <span className="h-9 w-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {isKm ? (contact.addressKm || contact.addressEn) : (contact.addressEn || contact.addressKm)}
                  </span>
                </div>

                <div className="flex items-center gap-3 py-2.5">
                  <span className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Clock className="h-4 w-4" />
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {isKm ? (contact.hoursKm || contact.hoursEn) : (contact.hoursEn || contact.hoursKm)}
                  </span>
                </div>
              </div>
            </div>

            {/* Social Channels */}
            <div className="contact-reveal contact-reveal-delay-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-5 shadow-sm transition-all duration-300 hover:shadow-md">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                {isKm ? 'បណ្តាញទំនាក់ទំនង' : 'Connect'}
              </h2>

              <div className="grid grid-cols-2 gap-2.5">
                {socialLinks.map((item) => {
                  const meta = SOCIAL_META[item.platform] || SOCIAL_META.website;
                  const isTel = typeof item.url === 'string' && item.url.startsWith('tel:');
                  return (
                    <a
                      key={item.id || item.platform}
                      href={item.url}
                      target={isTel ? undefined : '_blank'}
                      rel={isTel ? undefined : 'noopener noreferrer'}
                      className="group flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-2.5 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-sm"
                    >
                      <span
                        className={`h-9 w-9 rounded-lg ${meta.bg} text-white flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110`}
                      >
                        {meta.icon}
                      </span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate flex-1">
                        {item.label || meta.name}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600 shrink-0" />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Google Maps */}
          <div className="lg:col-span-7 contact-reveal contact-reveal-delay-3">
            <div className="h-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 sm:p-5 shadow-sm flex flex-col gap-3 transition-all duration-300 hover:shadow-md">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {isKm ? 'ទីតាំងហាង (Google Maps)' : 'Store Location'}
                  </h2>
                </div>
                <a
                  href={mapOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3.5 py-2 transition-all duration-300 hover:-translate-y-0.5 shadow-sm"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  {isKm ? 'បើកផែនទី' : 'Open Map'}
                </a>
              </div>

              <div className="relative flex-1 min-h-[340px] sm:min-h-[420px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
                <iframe
                  title={`${siteName} Google Map`}
                  src={mapEmbedUrl}
                  className="absolute left-0 right-0 -top-[128px] h-[calc(100%+128px)] w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
