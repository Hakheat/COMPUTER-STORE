import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Save,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Activity,
  Globe,
  MessageSquare,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';
const labelCls = 'block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5';

export function TelegramShopBotPage() {
  const { t } = useApp();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    botName: '',
    webhookUrl: '',
    welcomeMessage: '',
    allowKhqr: true,
    allowCod: true,
    enabled: true,
  });
  const [botToken, setBotToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cfg = useQuery({
    queryKey: ['tg-shop-config'],
    queryFn: async () => (await apiClient.get('/telegram/shop/config')).data.data,
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (cfg.data) {
      setForm({
        botName: cfg.data.botName || '',
        webhookUrl: cfg.data.webhookUrl || '',
        welcomeMessage: cfg.data.welcomeMessage || '',
        allowKhqr: Boolean(cfg.data.allowKhqr),
        allowCod: Boolean(cfg.data.allowCod),
        enabled: Boolean(cfg.data.enabled),
      });
    }
  }, [cfg.data]);

  const saveCfg = useMutation({
    mutationFn: () =>
      apiClient.patch('/telegram/shop/config', {
        ...form,
        ...(botToken.trim() ? { botToken: botToken.trim() } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tg-shop-config'] });
      setBotToken('');
      setVerifyResult(null);
      setErrorMsg('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const verifyToken = useMutation({
    mutationFn: () =>
      apiClient.post('/telegram/shop/verify-token', {
        ...(botToken.trim() ? { botToken: botToken.trim() } : {}),
      }),
    onSuccess: (res) => setVerifyResult(res.data.data),
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  if (cfg.isLoading) return <LoadingState label={t.loading} />;

  const polling = cfg.data?.polling;
  const tokenConfigured = Boolean(cfg.data?.tokenConfigured);
  const tokenDisplay = cfg.data?.tokenPreview
    ? `${cfg.data.tokenPreview.split('...')[0]}••••••••••••${cfg.data.tokenPreview.split('...')[1]}`
    : 'Not configured';

  return (
    <div className="w-full space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              <Bot className="h-5 w-5" />
            </span>
            {t.telegramShopBot || 'Shop Bot (Orders)'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Customer-facing bot where buyers browse all products and order directly in Telegram
          </p>
        </div>

        <Button onClick={() => saveCfg.mutate()} disabled={saveCfg.isPending}>
          <Save className="h-4 w-4" />
          {saveCfg.isPending ? 'Saving...' : t.save}
        </Button>
      </div>

      {/* 3 Compact Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Bot Status</p>
            <p className="text-lg font-bold mt-1 text-slate-900 dark:text-white">
              {form.enabled ? 'Active' : 'Paused'}
            </p>
          </div>
          <Badge tone={form.enabled ? 'green' : 'slate'}>{form.enabled ? 'enabled' : 'disabled'}</Badge>
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Live Polling</p>
            <p className="text-lg font-bold mt-1 text-slate-900 dark:text-white">
              {polling?.running ? 'Running' : 'Stopped'}
            </p>
          </div>
          <span className={`h-9 w-9 rounded-xl flex items-center justify-center ${polling?.running ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60' : 'bg-slate-100 text-slate-400 dark:bg-slate-800'}`}>
            <Activity className="h-4 w-4" />
          </span>
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">API Token</p>
            <p className="text-sm font-mono font-bold mt-1.5 text-slate-900 dark:text-white">
              {tokenDisplay}
            </p>
          </div>
          <Badge tone={tokenConfigured ? 'green' : 'amber'}>{tokenConfigured ? 'Saved' : 'Not Set'}</Badge>
        </Card>
      </div>

      {errorMsg && <ErrorState message={errorMsg} />}
      {saved && (
        <Card className="p-3.5 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          Shop bot settings saved.
        </Card>
      )}
      {polling?.lastError && (
        <ErrorState message={`Polling notice: ${polling.lastError}`} />
      )}

      {/* Clean 2-Column Organized Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Left Card: Bot Identity & Token */}
        <Card className="p-6 space-y-5 h-full flex flex-col">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <KeyRound className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Bot Credentials</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className={labelCls}>Shop Bot Username</label>
              <input
                value={form.botName}
                onChange={(e) => setForm({ ...form, botName: e.target.value })}
                placeholder="@computer01_bot"
                className={inputCls}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Saved API Token (Masked for Security)
                </label>
                <Badge tone={tokenConfigured ? 'green' : 'amber'}>
                  {tokenConfigured ? `Active (${cfg.data?.tokenPreview})` : 'Not Set'}
                </Badge>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-sm font-mono text-slate-700 dark:text-slate-200 flex items-center justify-between">
                <span className="truncate">{tokenDisplay}</span>
                <span className="text-[11px] font-sans text-slate-400 shrink-0 ml-2">Stored in DB</span>
              </div>
            </div>

            <div>
              <label className={labelCls}>Replace / Update API Token</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showToken ? 'text' : 'password'}
                    placeholder="Paste new token from @BotFather..."
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    className={`${inputCls} pr-9 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle token visibility"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={verifyToken.isPending}
                  onClick={() => verifyToken.mutate()}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verify
                </Button>
              </div>
              {verifyResult && (
                <p className={`mt-1.5 text-xs ${verifyResult.ok ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {verifyResult.ok
                    ? `Connected: @${verifyResult.bot?.username} (${verifyResult.bot?.firstName})`
                    : verifyResult.message}
                </p>
              )}
            </div>

            <div>
              <label className={`${labelCls} flex items-center gap-1.5`}>
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                Webhook URL (optional)
              </label>
              <input
                placeholder="https://your-domain.com/api/v1/telegram/webhook"
                value={form.webhookUrl}
                onChange={(e) => setForm({ ...form, webhookUrl: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        </Card>

        {/* Right Card: Greeting & Checkout Options */}
        <Card className="p-6 space-y-5 h-full flex flex-col">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <MessageSquare className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Welcome Message &amp; Checkout</h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className={labelCls}>Welcome Message</label>
              <textarea
                rows={4}
                value={form.welcomeMessage}
                onChange={(e) => setForm({ ...form, welcomeMessage: e.target.value })}
                className={inputCls}
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Options</p>

              {[
                { key: 'enabled', label: 'Bot Active', desc: 'Respond to /start, /shop, and customer orders' },
                { key: 'allowKhqr', label: 'Allow KHQR / Bakong', desc: 'Show KHQR payment button on products' },
                { key: 'allowCod', label: 'Allow Cash on Delivery', desc: 'Show COD payment button on products' },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{opt.label}</p>
                    <p className="text-xs text-slate-400">{opt.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(form[opt.key])}
                    onChange={() => setForm((p) => ({ ...p, [opt.key]: !p[opt.key] }))}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                </label>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
