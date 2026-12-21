import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Save, RotateCcw, Loader2, CheckCircle2, X, Image as ImageIcon } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

function DefaultLogoSvg({ className = 'h-11 w-11' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="csLogoPrevBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1d4ed8" />
          <stop offset="55%" stopColor="#2d22e0" />
          <stop offset="100%" stopColor="#4f46e5" />
        </linearGradient>
        <linearGradient id="csLogoPrevAccent" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#csLogoPrevBg)" />
      <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="13.25" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5" />
      <rect x="11" y="13" width="26" height="17" rx="3" fill="none" stroke="#fff" strokeWidth="2.6" />
      <path d="M16 21.5h5M24 19l4 2.5-4 2.5" fill="none" stroke="url(#csLogoPrevAccent)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 34.5h31l-2.6 2.8H11.1z" fill="#fff" />
      <circle cx="35.5" cy="12" r="3" fill="url(#csLogoPrevAccent)" />
    </svg>
  );
}

export function BrandingPage() {
  const { lang } = useApp();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    siteName: 'COMPUTER STORE',
    subtitle: 'Laptop & PC Store, Phnom Penh',
    logoUrl: '',
    footerText: 'COMPUTER STORE · Phnom Penh, Cambodia (Asia/Phnom_Penh) · USD & KHR',
  });
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const { data: branding, isLoading } = useQuery({
    queryKey: ['public-branding'],
    queryFn: async () => (await apiClient.get('/ecommerce/branding')).data.data,
  });

  useEffect(() => {
    if (branding) {
      setForm({
        siteName: branding.siteName || 'COMPUTER STORE',
        subtitle: branding.subtitle || '',
        logoUrl: branding.logoUrl || '',
        footerText: branding.footerText || '',
      });
    }
  }, [branding]);

  const saveMutation = useMutation({
    mutationFn: async (payload) => (await apiClient.put('/ecommerce/branding', payload)).data,
    onSuccess: (res) => {
      queryClient.setQueryData(['public-branding'], res.data);
      queryClient.invalidateQueries({ queryKey: ['public-branding'] });
      setFeedback({ type: 'success', text: lang === 'km' ? 'បានរក្សាទុកឈ្មោះ និង Logo ជោគជ័យ!' : 'Website branding saved!' });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiClient.post('/uploads/image', { dataUrl, folder: 'branding' });
      const url = res.data?.data?.url || res.data?.data?.secure_url;
      if (!url) throw new Error('Upload did not return an image URL');
      setForm((p) => ({ ...p, logoUrl: url }));
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.siteName.trim()) {
      setFeedback({ type: 'error', text: 'Website name is required.' });
      return;
    }
    saveMutation.mutate(form);
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {lang === 'km' ? 'ឈ្មោះ & Logo វេបសាយ' : 'Website Branding'}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {lang === 'km'
            ? 'កែប្រែឈ្មោះហាង អក្សរតូចខាងក្រោម និងផ្លាស់ប្តូរ Logo លើ Header វេបសាយ'
            : 'Update your website name, subtitle, logo, and footer text live.'}
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Live Preview Card */}
      <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-4">
          Live Header Preview
        </p>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-6 py-4 flex items-center gap-3 w-fit shadow-sm">
          {form.logoUrl ? (
            <img
              src={form.logoUrl}
              alt={form.siteName}
              className="h-11 w-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <DefaultLogoSvg className="h-11 w-11 shrink-0" />
          )}
          <div className="leading-tight">
            <p className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {form.siteName || 'COMPUTER STORE'}
            </p>
            {form.subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{form.subtitle}</p>
            )}
          </div>
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-6"
      >
        {isLoading ? (
          <div className="space-y-4">
            <div className="skeleton h-12 rounded-xl" />
            <div className="skeleton h-12 rounded-xl" />
            <div className="skeleton h-28 rounded-xl" />
          </div>
        ) : (
          <>
            {/* Logo Upload */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
                Website Logo (Cloudinary)
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="h-20 w-20 rounded-full border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center overflow-hidden shrink-0">
                  {form.logoUrl ? (
                    <img src={form.logoUrl} alt="Logo" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="h-7 w-7 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 space-y-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
                    >
                      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                      {uploading ? 'Uploading...' : 'Upload New Logo'}
                    </button>
                    {form.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, logoUrl: '' }))}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Reset Default Logo
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Website Name *
                </label>
                <input
                  value={form.siteName}
                  onChange={(e) => setForm((p) => ({ ...p, siteName: e.target.value }))}
                  placeholder="COMPUTER STORE"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Subtitle
                </label>
                <input
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="Laptop & PC Store, Phnom Penh"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                Footer Text
              </label>
              <input
                value={form.footerText}
                onChange={(e) => setForm((p) => ({ ...p, footerText: e.target.value }))}
                placeholder="CC Computer · Phnom Penh, Cambodia"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={saveMutation.isPending || uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold shadow-sm transition"
              >
                {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {lang === 'km' ? 'រក្សាទុកការផ្លាស់ប្តូរ' : 'Save Changes'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
