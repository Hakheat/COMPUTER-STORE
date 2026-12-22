import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Save,
  RotateCcw,
  Loader2,
  CheckCircle2,
  X,
  MapPin,
  Phone,
  Mail,
  Clock,
  Link2,
  ExternalLink,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';

const DEFAULT_CONTACT = {
  phone: '+855 23 888 999',
  email: 'support@computerstore.kh',
  addressEn: 'Phnom Penh, Cambodia',
  addressKm: 'រាជធានីភ្នំពេញ, កម្ពុជា',
  hoursEn: 'Mon – Sun · 8:00 AM – 8:00 PM',
  hoursKm: 'ច័ន្ទ – អាទិត្យ · 8:00 – 20:00',
  mapQuery: 'Phnom Penh, Cambodia',
  mapEmbedUrl: '',
};

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

export function ContactSettingsPage() {
  const { lang } = useApp();
  const isKm = lang === 'km';
  const queryClient = useQueryClient();

  const [form, setForm] = useState(DEFAULT_CONTACT);
  const [feedback, setFeedback] = useState(null);

  const { data: contact, isLoading } = useQuery({
    queryKey: ['public-contact'],
    queryFn: async () => (await apiClient.get('/ecommerce/contact')).data.data,
  });

  useEffect(() => {
    if (contact) {
      setForm({
        phone: contact.phone ?? DEFAULT_CONTACT.phone,
        email: contact.email ?? DEFAULT_CONTACT.email,
        addressEn: contact.addressEn ?? DEFAULT_CONTACT.addressEn,
        addressKm: contact.addressKm ?? DEFAULT_CONTACT.addressKm,
        hoursEn: contact.hoursEn ?? DEFAULT_CONTACT.hoursEn,
        hoursKm: contact.hoursKm ?? DEFAULT_CONTACT.hoursKm,
        mapQuery: contact.mapQuery ?? DEFAULT_CONTACT.mapQuery,
        mapEmbedUrl: contact.mapEmbedUrl ?? '',
      });
    }
  }, [contact]);

  const saveMutation = useMutation({
    mutationFn: async (payload) => (await apiClient.put('/ecommerce/contact', payload)).data,
    onSuccess: (res) => {
      queryClient.setQueryData(['public-contact'], res.data);
      queryClient.invalidateQueries({ queryKey: ['public-contact'] });
      setFeedback({
        type: 'success',
        text: isKm ? 'បានរក្សាទុកព័ត៌មានទំនាក់ទំនង និងផែនទីជោគជ័យ!' : 'Contact page settings saved!',
      });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  function handleSubmit(e) {
    e.preventDefault();
    setFeedback(null);
    saveMutation.mutate(form);
  }

  function handleReset() {
    setForm(DEFAULT_CONTACT);
    setFeedback(null);
  }

  const trimmedEmbed = form.mapEmbedUrl.trim();
  const hasCustomEmbed = trimmedEmbed.startsWith('https://');
  const queryForMap = encodeURIComponent(form.mapQuery.trim() || 'Phnom Penh, Cambodia');
  const previewMapSrc = hasCustomEmbed
    ? trimmedEmbed
    : `https://www.google.com/maps?q=${queryForMap}&z=15&output=embed`;

  return (
    <div className="w-full space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isKm ? 'ការកំណត់ទំព័រ Contact Us' : 'Contact Page Settings'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isKm
              ? 'កែប្រែលេខទូរស័ព្ទ អ៊ីមែល អាសយដ្ឋាន ម៉ោងបើកហាង និងទីតាំង Google Maps នៅលើទំព័រ Contact Us។'
              : 'Configure store phone, email, address, opening hours, and Google Maps location shown on /contact.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/settings/social-links"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <Link2 className="h-3.5 w-3.5 text-blue-600" />
            {isKm ? 'កែ Social Links' : 'Manage Social Links'}
          </Link>
          <Link
            to="/contact"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {isKm ? 'មើលទំព័រ' : 'View Page'}
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-400">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 xl:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 shadow-sm flex flex-col justify-between"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-blue-600" />
                    {isKm ? 'លេខទូរស័ព្ទ' : 'Phone Number'}
                  </span>
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+855 23 888 999"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-indigo-600" />
                    {isKm ? 'អ៊ីមែល' : 'Email Address'}
                  </span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="support@computerstore.kh"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  {isKm ? 'អាសយដ្ឋាន (English)' : 'Address (English)'}
                </label>
                <input
                  type="text"
                  value={form.addressEn}
                  onChange={(e) => setForm((p) => ({ ...p, addressEn: e.target.value }))}
                  placeholder="Phnom Penh, Cambodia"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  {isKm ? 'អាសយដ្ឋាន (ខ្មែរ)' : 'Address (Khmer)'}
                </label>
                <input
                  type="text"
                  value={form.addressKm}
                  onChange={(e) => setForm((p) => ({ ...p, addressKm: e.target.value }))}
                  placeholder="រាជធានីភ្នំពេញ, កម្ពុជា"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    {isKm ? 'ម៉ោងបើកហាង (English)' : 'Business Hours (English)'}
                  </span>
                </label>
                <input
                  type="text"
                  value={form.hoursEn}
                  onChange={(e) => setForm((p) => ({ ...p, hoursEn: e.target.value }))}
                  placeholder="Mon – Sun · 8:00 AM – 8:00 PM"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  {isKm ? 'ម៉ោងបើកហាង (ខ្មែរ)' : 'Business Hours (Khmer)'}
                </label>
                <input
                  type="text"
                  value={form.hoursKm}
                  onChange={(e) => setForm((p) => ({ ...p, hoursKm: e.target.value }))}
                  placeholder="ច័ន្ទ – អាទិត្យ · 8:00 – 20:00"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <label className={labelCls}>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber-600" />
                    {isKm ? 'ទីតាំង Google Maps (ឈ្មោះទីកន្លែង ឬ លេខ Coordinate)' : 'Google Maps Location Query (Place Name or Lat,Lng)'}
                  </span>
                </label>
                <input
                  type="text"
                  value={form.mapQuery}
                  onChange={(e) => setForm((p) => ({ ...p, mapQuery: e.target.value }))}
                  placeholder="e.g. AEON Mall Phnom Penh or 11.5564,104.9282"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>
                  {isKm ? 'Google Maps Embed URL (ស្រេចចិត្ត — ប្រសិនបើមាន link iframe)' : 'Custom Google Maps Embed URL (Optional)'}
                </label>
                <input
                  type="url"
                  value={form.mapEmbedUrl}
                  onChange={(e) => setForm((p) => ({ ...p, mapEmbedUrl: e.target.value }))}
                  placeholder="https://www.google.com/maps/embed?pb=..."
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <RotateCcw className="h-4 w-4" />
                {isKm ? 'កំណត់លំនាំដើម' : 'Reset Default'}
              </button>

              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition disabled:opacity-50"
              >
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isKm ? 'រក្សាទុក' : 'Save Contact Settings'}
              </button>
            </div>
          </form>

          {/* Live Map Preview */}
          <div className="lg:col-span-6 xl:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-600" />
                {isKm ? 'មើលផែនទីជាមុន' : 'Live Map Preview'}
              </h2>
              <span className="text-[11px] text-slate-400">Google Maps</span>
            </div>
            <div className="relative flex-1 min-h-[340px] lg:min-h-[460px] w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
              <iframe
                title="Google Maps Preview"
                src={previewMapSrc}
                className="absolute left-0 right-0 -top-[128px] h-[calc(100%+128px)] w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
