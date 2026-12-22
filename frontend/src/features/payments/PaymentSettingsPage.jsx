import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Loader2, CheckCircle2, X, QrCode, Landmark, Banknote, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5';

function SecretInput({ value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`${inputCls} pr-10 font-mono`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
        aria-label={show ? 'Hide key' : 'Show key'}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
        checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export function PaymentSettingsPage() {
  const { lang } = useApp();
  const isKm = lang === 'km';
  const qc = useQueryClient();

  const [feedback, setFeedback] = useState(null);
  const [form, setForm] = useState({
    khqrEnabled: true,
    khqrAccountId: '',
    khqrMerchantId: '',
    khqrMerchantName: '',
    khqrMerchantCity: 'Phnom Penh',
    khqrApiUrl: 'https://api-bakong.nbc.gov.kh',
    khqrMerchantToken: '',
    khqrApiKeys: [{ id: 'key_1', label: 'API Key 1', key: '' }],
    khqrWebhookSecret: '',
    abaEnabled: false,
    abaMode: 'sandbox',
    abaMerchantId: '',
    abaApiKey: '',
    abaSecretKey: '',
    abaApiUrl: 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase',
    codEnabled: true,
    bankTransferEnabled: true,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: async () => (await apiClient.get('/payments/settings')).data.data,
  });

  useEffect(() => {
    if (data) {
      const normalizedKeys =
        Array.isArray(data.khqrApiKeys) && data.khqrApiKeys.length > 0
          ? data.khqrApiKeys
          : [{ id: 'key_1', label: 'API Key 1', key: data.khqrMerchantToken || '' }];
      setForm((prev) => ({ ...prev, ...data, khqrApiKeys: normalizedKeys }));
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (payload) => apiClient.put('/payments/settings', payload),
    onSuccess: (res) => {
      qc.setQueryData(['payment-settings'], res.data.data);
      qc.invalidateQueries({ queryKey: ['payment-settings'] });
      setFeedback({
        type: 'success',
        text: isKm ? 'បានរក្សាទុកការកំណត់ការទូទាត់ជោគជ័យ!' : 'Payment settings saved.',
      });
    },
    onError: (err) => setFeedback({ type: 'error', text: getApiErrorMessage(err) }),
  });

  if (isLoading) return <LoadingState label="Loading..." />;
  if (error) return <ErrorState message={getApiErrorMessage(error)} />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setFeedback(null);
        saveMutation.mutate(form);
      }}
      className="w-full space-y-5 animate-fade-in-up"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {isKm ? 'ការកំណត់ការទូទាត់ (Payment Setting)' : 'Payment Setting'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isKm ? 'កំណត់ KHQR Bakong, ABA PayWay និង API Key' : 'KHQR Bakong, ABA PayWay & API Keys'}
          </p>
        </div>
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isKm ? 'រក្សាទុក' : 'Save Settings'}
        </Button>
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

      {/* Gateways Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* KHQR Bakong */}
        <Card className="p-5 sm:p-6 space-y-4 h-full flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <QrCode className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">KHQR Bakong</h2>
                <Badge tone={form.khqrEnabled ? 'green' : 'slate'}>
                  {form.khqrEnabled ? 'Active' : 'Disabled'}
                </Badge>
              </div>
            </div>
            <Toggle checked={Boolean(form.khqrEnabled)} onChange={(v) => setForm((p) => ({ ...p, khqrEnabled: v }))} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={labelCls}>Bakong Account ID</label>
              <input
                value={form.khqrAccountId}
                onChange={(e) => setForm((p) => ({ ...p, khqrAccountId: e.target.value }))}
                placeholder="name@aba"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                {isKm ? 'Merchant ID / លេខកុងធនាគារ' : 'Merchant ID / Bank Account'}
              </label>
              <input
                value={form.khqrMerchantId}
                onChange={(e) => setForm((p) => ({ ...p, khqrMerchantId: e.target.value }))}
                placeholder="e.g. 001234567"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Merchant Name</label>
            <input
              value={form.khqrMerchantName}
              onChange={(e) => setForm((p) => ({ ...p, khqrMerchantName: e.target.value }))}
              placeholder="Computer Store KH"
              className={inputCls}
            />
          </div>

          {/* Multiple API Keys */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isKm ? 'API Keys' : 'Bakong API Keys'}
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => {
                    const nextNum = (p.khqrApiKeys?.length || 0) + 1;
                    return {
                      ...p,
                      khqrApiKeys: [
                        ...(p.khqrApiKeys || []),
                        { id: `key_${Date.now()}_${nextNum}`, label: `API Key ${nextNum}`, key: '' },
                      ],
                    };
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                {isKm ? 'បន្ថែម API Key' : 'Add API Key'}
              </button>
            </div>

            <div className="space-y-2.5">
              {(form.khqrApiKeys || []).map((item, idx) => (
                <div key={item.id || idx} className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <SecretInput
                      value={item.key}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          khqrApiKeys: p.khqrApiKeys.map((k, i) =>
                            i === idx ? { ...k, key: e.target.value } : k
                          ),
                        }))
                      }
                      placeholder="eyJhbGciOi..."
                    />
                  </div>
                  {(form.khqrApiKeys || []).length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          khqrApiKeys: p.khqrApiKeys.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition shrink-0"
                      title="Remove API Key"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* ABA PayWay */}
        <Card className="p-5 sm:p-6 space-y-4 h-full flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Landmark className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">ABA PayWay</h2>
                <Badge tone={form.abaEnabled ? 'green' : 'slate'}>
                  {form.abaEnabled ? 'Active' : 'Disabled'}
                </Badge>
              </div>
            </div>
            <Toggle checked={Boolean(form.abaEnabled)} onChange={(v) => setForm((p) => ({ ...p, abaEnabled: v }))} />
          </div>

          <div>
            <label className={labelCls}>Merchant ID</label>
            <input
              value={form.abaMerchantId}
              onChange={(e) => setForm((p) => ({ ...p, abaMerchantId: e.target.value }))}
              placeholder="ec000001"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>API Key</label>
            <SecretInput
              value={form.abaApiKey}
              onChange={(e) => setForm((p) => ({ ...p, abaApiKey: e.target.value }))}
              placeholder="ABA PayWay API Key"
            />
          </div>

          <div>
            <label className={labelCls}>Secret Key</label>
            <SecretInput
              value={form.abaSecretKey}
              onChange={(e) => setForm((p) => ({ ...p, abaSecretKey: e.target.value }))}
              placeholder="ABA PayWay Secret Key"
            />
          </div>
        </Card>
      </div>

      {/* Other Methods */}
      <Card className="p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-3">
              <Banknote className="h-5 w-5 text-emerald-600" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Cash on Delivery (COD)</span>
            </div>
            <Toggle checked={Boolean(form.codEnabled)} onChange={(v) => setForm((p) => ({ ...p, codEnabled: v }))} />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 px-4 py-3">
            <div className="flex items-center gap-3">
              <Landmark className="h-5 w-5 text-indigo-600" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">Bank Transfer / Manual</span>
            </div>
            <Toggle
              checked={Boolean(form.bankTransferEnabled)}
              onChange={(v) => setForm((p) => ({ ...p, bankTransferEnabled: v }))}
            />
          </div>
        </div>
      </Card>
    </form>
  );
}
