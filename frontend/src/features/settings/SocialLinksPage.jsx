import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  X,
  Loader2,
  CheckCircle2,
  Link2,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { SOCIAL_META } from '../../components/ui/FloatingSocialBar.jsx';

const PLATFORMS = Object.keys(SOCIAL_META);

const EMPTY_FORM = {
  platform: 'facebook',
  label: 'Facebook',
  url: '',
  sortOrder: 0,
  active: true,
};

export function SocialLinksPage() {
  const { lang } = useApp();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [feedback, setFeedback] = useState(null);

  const { data: links = [], isLoading } = useQuery({
    queryKey: ['admin-social-links'],
    queryFn: async () => (await apiClient.get('/ecommerce/social-links/all')).data.data || [],
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-social-links'] });
    queryClient.invalidateQueries({ queryKey: ['public-social-links'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editing?.id) {
        return (await apiClient.put(`/ecommerce/social-links/${editing.id}`, payload)).data;
      }
      return (await apiClient.post('/ecommerce/social-links', payload)).data;
    },
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      setFeedback({ type: 'success', text: editing ? 'Link updated!' : 'Social link added!' });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, patch }) => (await apiClient.put(`/ecommerce/social-links/${id}`, patch)).data,
    onSuccess: () => invalidate(),
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => (await apiClient.delete(`/ecommerce/social-links/${id}`)).data,
    onSuccess: () => {
      invalidate();
      setFeedback({ type: 'success', text: 'Social link deleted.' });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sortOrder: links.length });
    setFeedback(null);
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditing(item);
    setForm({
      platform: item.platform || 'website',
      label: item.label || '',
      url: item.url || '',
      sortOrder: Number(item.sortOrder ?? 0),
      active: item.active !== false,
    });
    setFeedback(null);
    setModalOpen(true);
  }

  async function handleMove(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= links.length) return;
    const a = links[index];
    const b = links[target];
    await Promise.all([
      updateMutation.mutateAsync({ id: a.id, patch: { sortOrder: target } }),
      updateMutation.mutateAsync({ id: b.id, patch: { sortOrder: index } }),
    ]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.url.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a link URL (e.g. https://... or tel:...).' });
      return;
    }
    saveMutation.mutate(form);
  }

  const activeCount = links.filter((l) => l.active !== false).length;
  const hiddenCount = links.length - activeCount;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'km' ? 'គ្រប់គ្រង Social Links' : 'Social Links Manager'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {lang === 'km'
              ? 'គ្រប់គ្រង Link បណ្តាញសង្គម (Facebook, Telegram, WhatsApp, WeChat...) លើវេបសាយ'
              : 'Manage floating social button links displayed on your website.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-semibold shadow-sm transition"
        >
          <Plus className="h-4 w-4" />
          {lang === 'km' ? 'បន្ថែម Link ថ្មី' : 'Add Social Link'}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Links</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{links.length}</p>
        </div>
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{activeCount}</p>
        </div>
        <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hidden</p>
          <p className="mt-2 text-2xl font-bold text-slate-500 dark:text-slate-400">{hiddenCount}</p>
        </div>
      </div>

      {/* Data Records Card */}
      <div className="card-3d-static rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-14 rounded-xl" />
            ))}
          </div>
        ) : links.length === 0 ? (
          <div className="p-12 text-center">
            <Link2 className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
              {lang === 'km' ? 'មិនទាន់មាន Social Link ទេ' : 'No custom links added yet'}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {lang === 'km'
                ? 'ចុច "បន្ថែម Link ថ្មី" ដើម្បីកំណត់ Facebook, Telegram, WhatsApp ឬ WeChat។'
                : 'Add links to customize the floating social buttons on your storefront.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 w-14">#</th>
                  <th className="px-5 py-3.5">Platform</th>
                  <th className="px-5 py-3.5">URL</th>
                  <th className="px-5 py-3.5 w-28">Status</th>
                  <th className="px-5 py-3.5 text-right w-52">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {links.map((item, index) => {
                  const meta = SOCIAL_META[item.platform] || SOCIAL_META.website;
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="px-5 py-3.5 font-semibold text-slate-400">{index + 1}</td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`h-9 w-9 rounded-full ${meta.bg} text-white flex items-center justify-center shrink-0 shadow-sm`}
                          >
                            {meta.icon}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">{item.label}</p>
                            <p className="text-xs text-slate-400 capitalize">{item.platform}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 max-w-xs">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline truncate max-w-full"
                        >
                          <span className="truncate">{item.url}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.active !== false
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {item.active !== false ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMove(index, -1)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === links.length - 1}
                            onClick={() => handleMove(index, 1)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateMutation.mutate({ id: item.id, patch: { active: item.active === false } })}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={item.active !== false ? 'Hide' : 'Show'}
                          >
                            {item.active !== false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                            title="Edit"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm('Delete this social link?')) {
                                deleteMutation.mutate(item.id);
                              }
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Popup Form (Full-screen blurred portal) */}
      {modalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 backdrop-blur-md p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-in-up">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editing ? 'Edit Social Link' : 'Add Social Link'}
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

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Platform
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PLATFORMS.map((p) => {
                      const meta = SOCIAL_META[p];
                      const selected = form.platform === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              platform: p,
                              label: editing ? prev.label : meta.name,
                            }))
                          }
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            selected
                              ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className={`h-6 w-6 rounded-full ${meta.bg} text-white flex items-center justify-center shrink-0 scale-75`}>
                            {meta.icon}
                          </span>
                          <span className="truncate">{meta.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Display Label *
                    </label>
                    <input
                      value={form.label}
                      onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                      placeholder="e.g. Facebook Page"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Link URL *
                    </label>
                    <input
                      value={form.url}
                      onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
                      placeholder="https://t.me/your_bot or https://facebook.com/..."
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
                  Show on website floating bar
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
                    disabled={saveMutation.isPending}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2 text-sm font-semibold transition"
                  >
                    {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editing ? 'Save Changes' : 'Save Link'}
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
