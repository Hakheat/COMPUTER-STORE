import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, LogOut, Palette, RotateCcw, Store } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApp } from '../../contexts/AppContext.jsx';
import { Button, Card } from '../../components/ui/index.jsx';

const HEADER_PRESETS = [
  { label: 'Default', bg: '', text: '' },
  { label: 'Royal Blue', bg: '#1d4ed8', text: '#ffffff' },
  { label: 'Indigo', bg: '#2d22e0', text: '#ffffff' },
  { label: 'Deep Navy', bg: '#0f172a', text: '#ffffff' },
  { label: 'Emerald', bg: '#047857', text: '#ffffff' },
  { label: 'Crimson', bg: '#be123c', text: '#ffffff' },
  { label: 'Angkor Gold', bg: '#d97706', text: '#ffffff' },
  { label: 'Soft Cream', bg: '#fef3c7', text: '#1e293b' },
];

const SIDEBAR_PRESETS = [
  { label: 'Default', bg: '', text: '' },
  { label: 'Deep Navy', bg: '#0b1130', text: '#f8fafc' },
  { label: 'Slate Dark', bg: '#0f172a', text: '#f1f5f9' },
  { label: 'Royal Indigo', bg: '#1e1b4b', text: '#f8fafc' },
  { label: 'Forest Green', bg: '#064e3b', text: '#f0fdf4' },
  { label: 'Burgundy', bg: '#4c0519', text: '#fff1f2' },
  { label: 'Ice Blue', bg: '#eff6ff', text: '#0f172a' },
  { label: 'Warm Sand', bg: '#fffbeb', text: '#1e293b' },
];

function ColorPickerRow({ title, description, value, textValue, presets, onSelect, onColorChange, onTextChange }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold cursor-pointer">
            <input
              type="color"
              value={value || '#2d22e0'}
              onChange={(e) => onColorChange(e.target.value)}
              className="h-5 w-5 rounded border-0 bg-transparent p-0 cursor-pointer"
            />
            <span className="font-mono text-slate-600 dark:text-slate-300">
              {value ? value.toUpperCase() : 'Default'}
            </span>
          </label>
        </div>
      </div>

      {/* Color Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4 gap-2.5">
        {presets.map((preset) => {
          const isSelected = (value || '') === preset.bg;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onSelect(preset)}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                isSelected
                  ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/50 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <span
                className="h-6 w-6 rounded-lg border border-slate-300/70 dark:border-slate-600 shrink-0 flex items-center justify-center shadow-xs"
                style={{ backgroundColor: preset.bg || undefined }}
              >
                {isSelected && (
                  <Check
                    className="h-3.5 w-3.5"
                    style={{ color: preset.text || '#2563eb' }}
                  />
                )}
              </span>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                {preset.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Text Color Selector */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Text color:</span>
        {[
          { label: 'Auto', val: '' },
          { label: 'White', val: '#ffffff' },
          { label: 'Dark', val: '#0f172a' },
        ].map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => onTextChange(opt.val)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${
              (textValue || '') === opt.val
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProfileAppearancePage() {
  const { user, logout } = useAuth();
  const { adminTheme, setAdminTheme, resetAdminTheme, t, lang } = useApp();
  const navigate = useNavigate();

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="w-full space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin"
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Palette className="h-5 w-5 text-blue-600" />
              {lang === 'km' ? 'គណនី & កំណត់ពណ៌' : 'Profile & Appearance'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'km'
                ? 'កំណត់ពណ៌ Header និង Sidebar តាមចំណង់ចំណូលចិត្ត'
                : 'Customize Admin Header and Sidebar colors'}
            </p>
          </div>
        </div>

        <Button type="button" variant="outline" onClick={resetAdminTheme}>
          <RotateCcw className="h-4 w-4" />
          {lang === 'km' ? 'កំណត់ដើមវិញ' : 'Reset Default'}
        </Button>
      </div>

      {/* User Profile Card */}
      <Card className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-lg flex items-center justify-center shrink-0 shadow-md">
            {initials}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">{user?.name || 'User'}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{user?.email || '—'}</p>
            <span className="inline-block mt-1 rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-300">
              {user?.roleName || 'Staff'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/">
            <Button type="button" variant="outline">
              <Store className="h-4 w-4" />
              {t.storefront}
            </Button>
          </Link>
          <Button type="button" variant="outline" onClick={handleLogout} className="text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40">
            <LogOut className="h-4 w-4" />
            {t.logout}
          </Button>
        </div>
      </Card>

      {/* Live Preview */}
      <Card className="p-5 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {lang === 'km' ? 'មើលគំរូផ្ទាល់ (Live Preview)' : 'Live Preview'}
        </h2>
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 flex h-28 sm:h-32">
          <div
            className="w-24 sm:w-36 md:w-44 p-3 flex flex-col justify-between border-r border-slate-200/40 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shrink-0"
            style={{
              backgroundColor: adminTheme.sidebarBg || undefined,
              color: adminTheme.sidebarText || undefined,
            }}
          >
            <div className="text-xs font-bold truncate">Sidebar</div>
            <div className="space-y-1.5 opacity-80">
              <div className="h-2 w-full max-w-[80px] rounded bg-current opacity-50" />
              <div className="h-2 w-3/4 max-w-[64px] rounded bg-current opacity-35" />
              <div className="h-2 w-5/6 max-w-[96px] rounded bg-current opacity-35" />
            </div>
          </div>
          <div className="flex-1 min-w-0 flex flex-col bg-slate-50 dark:bg-slate-950">
            <div
              className="h-10 px-4 border-b border-slate-200/40 flex items-center justify-between bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
              style={{
                backgroundColor: adminTheme.headerBg || undefined,
                color: adminTheme.headerText || undefined,
              }}
            >
              <span className="text-xs font-bold">Header Bar</span>
              <span className="h-4 w-4 rounded-full bg-current opacity-30" />
            </div>
            <div className="flex-1 p-3 flex items-center">
              <span className="text-[11px] text-slate-400">
                {lang === 'km' ? 'ការផ្លាស់ប្ដូរត្រូវបានរក្សាទុកភ្លាមៗ' : 'Changes are applied and saved automatically'}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Color Pickers — Full-width responsive 2-column grid on desktop */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card className="p-5 sm:p-6">
          <ColorPickerRow
            title={lang === 'km' ? 'ពណ៌ Header (Header Color)' : 'Header Color'}
            description={lang === 'km' ? 'ជ្រើសពណ៌ផ្ទៃខាងលើនៃ Admin Dashboard' : 'Choose the background color for the top header bar'}
            value={adminTheme.headerBg}
            textValue={adminTheme.headerText}
            presets={HEADER_PRESETS}
            onSelect={(p) => setAdminTheme({ headerBg: p.bg, headerText: p.text })}
            onColorChange={(bg) => setAdminTheme({ headerBg: bg })}
            onTextChange={(text) => setAdminTheme({ headerText: text })}
          />
        </Card>

        <Card className="p-5 sm:p-6">
          <ColorPickerRow
            title={lang === 'km' ? 'ពណ៌ Sidebar (Sidebar Color)' : 'Sidebar Color'}
            description={lang === 'km' ? 'ជ្រើសពណ៌ផ្ទៃខាងឆ្វេងនៃ Admin Dashboard' : 'Choose the background color for the left sidebar menu'}
            value={adminTheme.sidebarBg}
            textValue={adminTheme.sidebarText}
            presets={SIDEBAR_PRESETS}
            onSelect={(p) => setAdminTheme({ sidebarBg: p.bg, sidebarText: p.text })}
            onColorChange={(bg) => setAdminTheme({ sidebarBg: bg })}
            onTextChange={(text) => setAdminTheme({ sidebarText: text })}
          />
        </Card>
      </div>
    </div>
  );
}
