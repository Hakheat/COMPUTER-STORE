import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApp } from '../../contexts/AppContext.jsx';
import { apiClient, getApiErrorMessage } from '../../services/api/client.js';
import '../../styles/login-page.css';

/* Traditional Khmer Kbach Phka Chan (ផ្កាច័ន្ទ) 8-petal floral rosette */
function PhkaChanMandala({ className }) {
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);
  const subPetals = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5);
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none" aria-hidden="true">
      <circle cx="100" cy="100" r="94" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 4" />
      <circle cx="100" cy="100" r="82" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="62" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="100" cy="100" r="24" stroke="currentColor" strokeWidth="1.2" />
      {petals.map((deg) => (
        <g key={`p-${deg}`} transform={`rotate(${deg} 100 100)`}>
          <path
            d="M100 14 C112 36 116 54 100 76 C84 54 88 36 100 14 Z"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="currentColor"
            fillOpacity="0.12"
          />
          <path
            d="M100 24 C106 38 107 52 100 66 C93 52 94 38 100 24 Z"
            stroke="currentColor"
            strokeWidth="0.9"
          />
          <circle cx="100" cy="10" r="2.2" fill="currentColor" />
        </g>
      ))}
      {subPetals.map((deg) => (
        <g key={`sp-${deg}`} transform={`rotate(${deg} 100 100)`}>
          <path
            d="M100 32 C108 46 108 60 100 76 C92 60 92 46 100 32 Z"
            stroke="currentColor"
            strokeWidth="1"
            fill="currentColor"
            fillOpacity="0.06"
          />
        </g>
      ))}
      <circle cx="100" cy="100" r="10" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="100" cy="100" r="4" fill="currentColor" />
    </svg>
  );
}

/* Corner Khmer Kbach floral scroll ornament */
function KbachCorner({ className }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M4 44 V14 C4 8.5 8.5 4 14 4 H44" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10 38 V16 C10 12.7 12.7 10 16 10 H38" stroke="currentColor" strokeWidth="0.9" opacity="0.7" />
      <path
        d="M10 10 C16 10 18 14 14 17 C11 19 8 16 10 12"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="17" cy="17" r="1.8" fill="currentColor" />
      <path d="M4 22 L10 18" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <path d="M22 4 L18 10" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

/* 4-point Khmer diamond star */
function StarIcon({ style, size = 14 }) {
  return (
    <svg
      className="kh-star"
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z" />
    </svg>
  );
}

const STARS = [
  { top: '8%', left: '10%', size: 14, dur: '3.6s', delay: '0s' },
  { top: '16%', left: '24%', size: 9, dur: '4.8s', delay: '0.8s' },
  { top: '12%', right: '14%', size: 16, dur: '4.2s', delay: '0.3s' },
  { top: '28%', right: '8%', size: 10, dur: '5.1s', delay: '1.2s' },
  { top: '42%', left: '6%', size: 12, dur: '4.5s', delay: '1.6s' },
  { top: '62%', left: '14%', size: 18, dur: '5.4s', delay: '0.5s' },
  { top: '78%', left: '9%', size: 11, dur: '3.9s', delay: '2.0s' },
  { top: '84%', right: '16%', size: 15, dur: '4.7s', delay: '0.9s' },
  { top: '66%', right: '10%', size: 10, dur: '3.8s', delay: '1.4s' },
  { top: '24%', left: '72%', size: 8, dur: '4.4s', delay: '2.2s' },
  { top: '88%', left: '34%', size: 9, dur: '5.0s', delay: '0.7s' },
  { top: '7%', left: '54%', size: 11, dur: '4.1s', delay: '1.8s' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { t, lang } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { data: branding } = useQuery({
    queryKey: ['public-branding'],
    queryFn: async () => (await apiClient.get('/ecommerce/branding')).data.data,
    staleTime: 5 * 60_000,
  });

  const siteName = branding?.siteName || t.appName || 'COMPUTER STORE';
  const siteLogoUrl = branding?.logoUrl || '';

  useEffect(() => {
    document.title = `${siteName} – ${t.login || 'Sign In'}`;
  }, [siteName, t.login]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.roleCode === 'CUSTOMER' ? '/' : '/admin');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kh-login-root">
      {/* Background Lattice & Ambient Glow */}
      <div className="kh-lattice" aria-hidden="true" />
      <div className="kh-orb kh-orb-1" aria-hidden="true" />
      <div className="kh-orb kh-orb-2" aria-hidden="true" />

      {/* Rotating Khmer Kbach Phka Chan Mandalas */}
      <PhkaChanMandala className="kh-mandala" />
      <PhkaChanMandala className="kh-mandala-inner" />

      {/* Twinkling Stars */}
      {STARS.map((s, idx) => (
        <StarIcon
          key={idx}
          size={s.size}
          style={{
            top: s.top,
            left: s.left,
            right: s.right,
            '--dur': s.dur,
            '--delay': s.delay,
          }}
        />
      ))}

      {/* Main Khmer Glassmorphic Login Card */}
      <div className="kh-card">
        <KbachCorner className="kh-corner tl" />
        <KbachCorner className="kh-corner tr" />
        <KbachCorner className="kh-corner bl" />
        <KbachCorner className="kh-corner br" />

        {/* Logo Medallion with Spinning Phka Chan Ring */}
        <div className="text-center mb-6 kh-stagger" style={{ '--d': '0.08s' }}>
          <div className="kh-emblem-wrap">
            <PhkaChanMandala className="kh-emblem-ring" />
            <div className="kh-emblem-core overflow-hidden">
              {siteLogoUrl ? (
                <img
                  src={siteLogoUrl}
                  alt={siteName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{String(siteName).charAt(0).toUpperCase()}</span>
              )}
            </div>
          </div>
          <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent">
            {siteName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300/90 mt-1 font-medium">
            {lang === 'km' ? 'សូមស្វាគមន៍មកកាន់ប្រព័ន្ធគ្រប់គ្រង' : 'Welcome back · Sign in to continue'}
          </p>
        </div>

        {/* Golden Kbach Divider */}
        <div className="kh-divider mb-5 kh-stagger" style={{ '--d': '0.14s' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 0 L14.8 9.2 L24 12 L14.8 14.8 L12 24 L9.2 14.8 L0 12 L9.2 9.2 Z" />
          </svg>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="kh-stagger" style={{ '--d': '0.2s' }}>
            <label className="block text-xs font-semibold text-amber-100/90 mb-1.5">
              {lang === 'km' ? 'អ៊ីមែល (Email)' : 'Email'}
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-amber-300/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className="kh-input pl-10 pr-3.5"
              />
            </div>
          </div>

          <div className="kh-stagger" style={{ '--d': '0.26s' }}>
            <label className="block text-xs font-semibold text-amber-100/90 mb-1.5">
              {lang === 'km' ? 'ពាក្យសម្ងាត់ (Password)' : 'Password'}
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-amber-300/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="kh-input pl-10 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-300 transition"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2 kh-stagger" style={{ '--d': '0.32s' }}>
            <button type="submit" disabled={loading} className="kh-submit">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.loading || 'Signing in...'}</span>
                </>
              ) : (
                <span>{t.login}</span>
              )}
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-[11px] text-slate-400/90 kh-stagger" style={{ '--d': '0.38s' }}>
          ✦ {lang === 'km' ? 'ប្រព័ន្ធគ្រប់គ្រងហាងកុំព្យូទ័រទំនើប' : 'Modern Computer Store Platform'} ✦
        </p>
      </div>
    </div>
  );
}
