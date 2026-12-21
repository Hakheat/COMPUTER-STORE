import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, CheckCircle2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Button, Card, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5';

export function SettingsPage() {
  const { t } = useApp();
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    storeName: '',
    storeNameKm: '',
    defaultCurrency: 'USD',
    khrExchangeRate: 4100,
    timezone: 'Asia/Phnom_Penh',
    defaultLanguage: 'en',
    supportPhone: '',
    supportEmail: '',
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await apiClient.get('/settings')).data.data,
  });

  useEffect(() => {
    if (data) setForm((prev) => ({ ...prev, ...data }));
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (payload) => apiClient.patch('/settings', payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      setErrorMsg('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  if (isLoading) return <LoadingState label={t.loading} />;
  if (error) return <ErrorState message={getApiErrorMessage(error)} />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveMutation.mutate({
          ...form,
          khrExchangeRate: Number(form.khrExchangeRate || 4100),
        });
      }}
      className="w-full space-y-5 animate-fade-in-up"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{t.settings}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Store profile, currency exchange rate, timezone, and contact details
          </p>
        </div>
        <Button type="submit" disabled={saveMutation.isPending}>
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : t.save}
        </Button>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}
      {saved && (
        <Card className="p-3.5 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Settings saved successfully.
        </Card>
      )}

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Store Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Store Name (English)</label>
            <input value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Store Name (Khmer)</label>
            <input value={form.storeNameKm} onChange={(e) => setForm({ ...form, storeNameKm: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Support Phone</label>
            <input value={form.supportPhone} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Support Email</label>
            <input type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} className={inputCls} />
          </div>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Localization &amp; Currency</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelCls}>Default Currency</label>
            <select value={form.defaultCurrency} onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })} className={inputCls}>
              <option value="USD">USD ($)</option>
              <option value="KHR">KHR (៛)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>1 USD to KHR Rate</label>
            <input type="number" min="1" value={form.khrExchangeRate} onChange={(e) => setForm({ ...form, khrExchangeRate: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Default Language</label>
            <select value={form.defaultLanguage} onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value })} className={inputCls}>
              <option value="en">English</option>
              <option value="km">Khmer (ភាសាខ្មែរ)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Timezone</label>
            <input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className={inputCls} />
          </div>
        </div>
      </Card>
    </form>
  );
}
