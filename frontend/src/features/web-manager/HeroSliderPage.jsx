import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Upload,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  ExternalLink,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';

const EMPTY_FORM = {
  title: '',
  imageUrl: '',
  linkUrl: '',
  sortOrder: 0,
  active: true,
};

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

export function HeroSliderPage() {
  const { lang } = useApp();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const { data: slides = [], isLoading } = useQuery({
    queryKey: ['admin-hero-slides'],
    queryFn: async () => (await apiClient.get('/ecommerce/hero-slides/all')).data.data || [],
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-hero-slides'] });
    queryClient.invalidateQueries({ queryKey: ['public-hero-slides'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editing?.id) {
        return (await apiClient.put(`/ecommerce/hero-slides/${editing.id}`, payload)).data;
      }
      return (await apiClient.post('/ecommerce/hero-slides', payload)).data;
    },
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      setFeedback({ type: 'success', text: editing ? 'Slide updated!' : 'Hero slide uploaded!' });
    },
    onError: (err) => {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, patch }) => (await apiClient.put(`/ecommerce/hero-slides/${id}`, patch)).data,
    onSuccess: () => invalidate(),
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => (await apiClient.delete(`/ecommerce/hero-slides/${id}`)).data,
    onSuccess: () => {
      invalidate();
      setFeedback({ type: 'success', text: 'Slide deleted.' });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sortOrder: slides.length });
    setFeedback(null);
    setModalOpen(true);
  }

  function openEdit(slide) {
    setEditing(slide);
    setForm({
      title: slide.title || '',
      imageUrl: slide.imageUrl || '',
      linkUrl: slide.linkUrl || '',
      sortOrder: Number(slide.sortOrder ?? 0),
      active: slide.active !== false,
    });
    setFeedback(null);
    setModalOpen(true);
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiClient.post('/uploads/image', {
        dataUrl,
        folder: 'hero-sliders',
      });
      const url = res.data?.data?.url || res.data?.data?.secure_url;
      if (!url) throw new Error('Upload did not return an image URL');
      setForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleMove(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;
    const a = slides[index];
    const b = slides[target];
    await Promise.all([
      updateMutation.mutateAsync({ id: a.id, patch: { sortOrder: target } }),
      updateMutation.mutateAsync({ id: b.id, patch: { sortOrder: index } }),
    ]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      setFeedback({ type: 'error', text: 'Please upload or enter a banner image URL.' });
      return;
    }
    saveMutation.mutate(form);
  }

  const activeCount = slides.filter((s) => s.active !== false).length;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'km' ? 'គ្រប់គ្រង Hero Slider' : 'Hero Slider Manager'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km'
              ? 'Upload រូបភាព Banner សម្រាប់បង្ហាញលើទំព័រដើមវេបសាយ (1600 × 600 px)'
              : 'Upload banner images for the website homepage slider (recommended 1600 × 600 px)'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition"
        >
          <Plus className="h-4 w-4" />
          {lang === 'km' ? 'បន្ថែម Banner ថ្មី' : 'Upload Banner'}
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && !modalOpen && (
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Banners</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{slides.length}</p>
        </div>
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active on Website</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{activeCount}</p>
        </div>
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recommended Ratio</p>
          <p className="mt-2 text-2xl font-bold text-blue-600 dark:text-blue-400">1600 × 600</p>
        </div>
      </div>

      {/* Slides List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2].map((i) => (
            <div key={i} className="skeleton h-64 rounded-2xl" />
          ))}
        </div>
      ) : slides.length === 0 ? (
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
          <ImageIcon className="h-10 w-10 text-slate-400 mx-auto" />
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'km' ? 'មិនទាន់មាន Hero Slider ទេ' : 'No hero banners uploaded yet'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {lang === 'km'
              ? 'ចុចប៊ូតុង "បន្ថែម Banner ថ្មី" ដើម្បី Upload រូបភាព។'
              : 'Click "Upload Banner" to add your first slider image.'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-semibold transition"
          >
            <Upload className="h-4 w-4" />
            {lang === 'km' ? 'Upload រូបភាព' : 'Upload Image'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              className="card-3d rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[8/3] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <img
                  src={slide.imageUrl}
                  alt={slide.title || `Banner ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <span
                  className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm ${
                    slide.active !== false
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {slide.active !== false ? 'Active' : 'Hidden'}
                </span>
                <span className="absolute top-3 right-3 rounded-full bg-slate-900/75 text-white px-2.5 py-1 text-[11px] font-bold">
                  #{index + 1}
                </span>
              </div>

              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                    {slide.title || `Banner ${index + 1}`}
                  </p>
                  {slide.linkUrl ? (
                    <a
                      href={slide.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-0.5 truncate max-w-full"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{slide.linkUrl}</span>
                    </a>
                  ) : (
                    <p className="text-xs text-slate-400 mt-0.5">No click link</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, -1)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                    title="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === slides.length - 1}
                    onClick={() => handleMove(index, 1)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                    title="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateMutation.mutate({ id: slide.id, patch: { active: slide.active === false } })}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title={slide.active !== false ? 'Hide banner' : 'Show banner'}
                  >
                    {slide.active !== false ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(slide)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                    title="Edit"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Delete this hero banner?')) {
                        deleteMutation.mutate(slide.id);
                      }
                    }}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Edit Modal (Full-screen blurred portal) */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 backdrop-blur-md p-4">
            <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-in-up">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editing ? 'Edit Hero Banner' : 'Upload Hero Banner'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                {feedback?.type === 'error' && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/50 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                    {feedback.text}
                  </div>
                )}

                {/* Image Upload Dropzone / Preview */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
                    Banner Image (Cloudinary) *
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="w-full aspect-[8/3] rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-800/50 overflow-hidden flex flex-col items-center justify-center transition relative"
                  >
                    {form.imageUrl ? (
                      <img src={form.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center px-4">
                        {uploading ? (
                          <Loader2 className="h-8 w-8 text-blue-600 animate-spin mx-auto" />
                        ) : (
                          <Upload className="h-8 w-8 text-slate-400 mx-auto" />
                        )}
                        <p className="mt-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                          {uploading ? 'Uploading to Cloudinary...' : 'Click to upload banner image (PNG, JPG, WebP)'}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">Recommended size: 1600 × 600 px</p>
                      </div>
                    )}
                    {uploading && form.imageUrl && (
                      <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center text-white text-sm font-semibold gap-2">
                        <Loader2 className="h-5 w-5 animate-spin" /> Uploading...
                      </div>
                    )}
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Or paste Image URL
                  </label>
                  <input
                    value={form.imageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder="https://res.cloudinary.com/..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Title / Alt Text
                    </label>
                    <input
                      value={form.title}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Gaming Laptop Promo"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Click Link (Optional)
                    </label>
                    <input
                      value={form.linkUrl}
                      onChange={(e) => setForm((p) => ({ ...p, linkUrl: e.target.value }))}
                      placeholder="https://... or /?search=asus"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Show immediately on website
                </label>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saveMutation.isPending || uploading}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold transition"
                  >
                    {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editing ? 'Save Changes' : 'Save Banner'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
