import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Send,
  Save,
  CheckCircle2,
  Bell,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Settings,
  X,
  Upload,
  Loader2,
  Trash2,
  CalendarClock,
} from 'lucide-react';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import { useApp } from '../../contexts/AppContext.jsx';
import { Badge, Button, Card, ErrorState, LoadingState } from '../../components/ui/index.jsx';

const inputCls =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40';

export function TelegramPage() {
  const { t } = useApp();
  const qc = useQueryClient();

  // Broadcast composer state
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [hour, setHour] = useState('12');
  const [minute, setMinute] = useState('00');
  const [ampm, setAmpm] = useState('AM');
  const [date, setDate] = useState('');
  const [intervalDelay, setIntervalDelay] = useState(3);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaName, setMediaName] = useState('');
  const [uploading, setUploading] = useState(false);

  // Settings popup state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [botName, setBotName] = useState('');
  const [botToken, setBotToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [groupChatId, setGroupChatId] = useState('');
  const [notifications, setNotifications] = useState({
    newOrder: true,
    paymentConfirmed: true,
    lowStock: true,
    repairRequest: true,
    dailySummary: true,
  });

  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const cfg = useQuery({
    queryKey: ['tg-config'],
    queryFn: async () => (await apiClient.get('/telegram/config')).data.data,
  });
  const schedules = useQuery({
    queryKey: ['tg-schedules'],
    queryFn: async () => (await apiClient.get('/telegram/schedules')).data.data,
  });

  useEffect(() => {
    if (cfg.data) {
      setBotName(cfg.data.botName || '');
      setGroupChatId(cfg.data.groupChatId || '');
      if (cfg.data.notifications) setNotifications(cfg.data.notifications);
    }
  }, [cfg.data]);

  function flashNotice(msg) {
    setNotice(msg);
    setErrorMsg('');
    setTimeout(() => setNotice(''), 3500);
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setMediaName(file.name);
    if (file.type.startsWith('image/')) {
      setUploading(true);
      try {
        const dataUri = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const { data } = await apiClient.post('/uploads/image', {
          image: dataUri,
          folder: 'electro-erp/broadcasts',
        });
        setMediaUrl(data.data.url);
      } catch (err) {
        setErrorMsg(getApiErrorMessage(err));
        setMediaName('');
      } finally {
        setUploading(false);
      }
    } else {
      setMediaUrl('');
    }
  }

  const saveCfg = useMutation({
    mutationFn: () =>
      apiClient.patch('/telegram/config', {
        botName,
        groupChatId,
        notifications,
        ...(botToken.trim() ? { botToken: botToken.trim() } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tg-config'] });
      setBotToken('');
      setVerifyResult(null);
      setSettingsOpen(false);
      flashNotice('Notification bot settings saved.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const verifyToken = useMutation({
    mutationFn: () =>
      apiClient.post('/telegram/verify-token', {
        ...(botToken.trim() ? { botToken: botToken.trim() } : {}),
      }),
    onSuccess: (res) => setVerifyResult(res.data.data),
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const sendNow = useMutation({
    mutationFn: () =>
      apiClient.post('/telegram/test-message', {
        chatId: groupChatId || undefined,
        title: title.trim() || undefined,
        text: text.trim(),
        mediaUrl: mediaUrl || undefined,
      }),
    onSuccess: () => {
      setTitle('');
      setText('');
      setMediaUrl('');
      setMediaName('');
      flashNotice('Broadcast message sent to Telegram.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const saveSchedule = useMutation({
    mutationFn: () =>
      apiClient.post('/telegram/schedules', {
        title: title.trim(),
        text: text.trim(),
        scheduledAt: date ? `${date} ${hour}:${minute} ${ampm}` : `${hour}:${minute} ${ampm}`,
        intervalDelay: Number(intervalDelay || 3),
        mediaUrl: mediaUrl || null,
        mediaName: mediaName || null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tg-schedules'] });
      setTitle('');
      setText('');
      setMediaUrl('');
      setMediaName('');
      flashNotice('Broadcast schedule saved.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  const deleteSchedule = useMutation({
    mutationFn: (id) => apiClient.delete(`/telegram/schedules/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tg-schedules'] }),
  });

  if (cfg.isLoading) return <LoadingState label={t.loading} />;

  return (
    <div className="w-full space-y-5 animate-fade-in-up">
      {/* Header with Settings Gear Icon */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Bell className="h-6 w-6 text-sky-500" />
            {t.telegramNotifyBot || 'Notify Bot (Group)'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Broadcast messages, schedule announcements &amp; send real-time order alerts
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone={cfg.data?.tokenConfigured ? 'green' : 'amber'}>
            {cfg.data?.tokenConfigured ? `Connected · @${botName}` : 'Token Not Set'}
          </Badge>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Bot API Token & Settings"
            aria-label="Bot settings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition shadow-sm"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>

      {errorMsg && !settingsOpen && <ErrorState message={errorMsg} />}
      {notice && (
        <Card className="p-3.5 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {notice}
        </Card>
      )}

      {/* Broadcast Message Composer Card */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Send className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Broadcast Message</h2>
        </div>

        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputCls}
        />

        <textarea
          rows={4}
          placeholder="Write message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={inputCls}
        />

        {/* Schedule Time & Date Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select value={hour} onChange={(e) => setHour(e.target.value)} className={inputCls}>
            {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((h) => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>

          <select value={minute} onChange={(e) => setMinute(e.target.value)} className={inputCls}>
            {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select value={ampm} onChange={(e) => setAmpm(e.target.value)} className={inputCls}>
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputCls}
          />
        </div>

        {/* Interval Delay */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Interval Delay between sends (seconds)
          </label>
          <input
            type="number"
            min="0"
            max="300"
            value={intervalDelay}
            onChange={(e) => setIntervalDelay(e.target.value)}
            className={inputCls}
          />
        </div>

        {/* Attached Media / Document */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Attached Media / Document (optional)
          </label>
          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-blue-400 bg-slate-50/40 dark:bg-slate-800/30 p-7 cursor-pointer transition text-center">
            <div className="h-11 w-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {uploading ? 'Uploading to Cloudinary...' : 'Upload Photo, Video, or Document'}
            </p>
            <p className="text-xs text-slate-400">
              Photos (PNG, JPG, WEBP) · Videos (MP4, MOV) · Documents (PDF, Word, Excel, ZIP) up to 50MB
            </p>
            <input
              type="file"
              accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.zip"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>

          {(mediaUrl || mediaName) && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-2.5">
              <div className="flex items-center gap-3 min-w-0">
                {mediaUrl && (
                  <img src={mediaUrl} alt="Preview" className="h-11 w-11 rounded-lg object-cover shrink-0" />
                )}
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                  {mediaName || mediaUrl}
                </span>
              </div>
              <button
                type="button"
                onClick={() => { setMediaUrl(''); setMediaName(''); }}
                className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1.5 rounded-lg"
                aria-label="Remove attachment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={saveSchedule.isPending || !text.trim()}
            onClick={() => saveSchedule.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold transition shadow-sm"
          >
            <Save className="h-4 w-4" />
            Save Schedule
          </button>

          <button
            type="button"
            disabled={sendNow.isPending || !text.trim()}
            onClick={() => sendNow.mutate()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-5 py-2.5 text-sm font-semibold transition shadow-sm"
          >
            <Send className="h-4 w-4" />
            {sendNow.isPending ? 'Sending...' : 'Send Now'}
          </button>
        </div>
      </Card>

      {/* Saved Schedules */}
      <Card className="p-5 space-y-2">
        <h2 className="text-sm font-bold mb-2 text-slate-900 dark:text-white flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-blue-600" />
          Saved Schedules
        </h2>
        {(schedules.data || []).length === 0 ? (
          <p className="text-sm text-slate-500 py-3">No scheduled broadcasts yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {schedules.data.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">{s.title || s.text}</p>
                  <p className="text-slate-400">{s.scheduledAt} · delay {s.intervalDelay}s</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone="blue">{s.status}</Badge>
                  <button onClick={() => deleteSchedule.mutate(s.id)} className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1 rounded">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Full-Screen Blurred Bot Settings Popup */}
      {settingsOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-slate-900/55 backdrop-blur-md"
              onClick={() => setSettingsOpen(false)}
              aria-hidden="true"
            />
            <Card className="relative z-10 w-full max-w-lg p-6 animate-fade-in-up shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Settings className="h-5 w-5 text-blue-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">Notify Bot Settings</h2>
                    <p className="text-xs text-slate-400">Configure API Token, Group/Channel Chat ID &amp; alerts</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {errorMsg && <ErrorState message={errorMsg} />}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Bot Username</label>
                  <input value={botName} onChange={(e) => setBotName(e.target.value)} className={inputCls} />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-500 flex items-center gap-1">
                      <KeyRound className="h-3.5 w-3.5" />
                      Bot API Token
                    </label>
                    <Badge tone={cfg.data?.tokenConfigured ? 'green' : 'amber'}>
                      {cfg.data?.tokenConfigured ? `Saved (${cfg.data?.tokenPreview})` : 'Not Set'}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showToken ? 'text' : 'password'}
                        placeholder="123456789:ABCdef... (leave blank to keep)"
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
                    <Button type="button" variant="outline" disabled={verifyToken.isPending} onClick={() => verifyToken.mutate()}>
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
                  <label className="block text-xs font-medium text-slate-500 mb-1">Default Group or Channel Chat ID</label>
                  <input placeholder="-1001234567890 or @your_channel" value={groupChatId} onChange={(e) => setGroupChatId(e.target.value)} className={inputCls} />
                </div>
              </div>

              <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold uppercase text-slate-500">Alert Triggers</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    ['newOrder', 'New Order Created'],
                    ['paymentConfirmed', 'Payment Confirmed'],
                    ['lowStock', 'Low / Out of Stock'],
                    ['repairRequest', 'New Repair Ticket'],
                    ['dailySummary', 'Daily Sales Summary'],
                  ].map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(notifications[key])}
                        onChange={() => setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" onClick={() => setSettingsOpen(false)}>{t.cancel}</Button>
                <Button type="button" disabled={saveCfg.isPending} onClick={() => saveCfg.mutate()}>
                  <Save className="h-4 w-4" />
                  {saveCfg.isPending ? 'Saving...' : t.save}
                </Button>
              </div>
            </Card>
          </div>,
          document.body
        )}
    </div>
  );
}
