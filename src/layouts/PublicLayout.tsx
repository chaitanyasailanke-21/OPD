import React, { useState, useRef, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Settings, X, LogIn, Info, FileText, Shield, AlertCircle } from 'lucide-react';
import { Logo } from '../components/brand/Logo';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { SkipToContent } from '../components/common/SkipToContent';
import { CookieBanner } from '../components/common/CookieBanner';

/* Colors from screenshots */
const G_DARK   = '#0a1628';   // deep navy (cookie bar + dark sections)
const G_NAV    = '#0d1f38';   // header navy
const G_MID    = '#1a4d35';   // login-page green for Login button
const G_ACCENT = '#2d6b4a';

export const PublicLayout: React.FC = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const location  = useLocation();
  const navigate  = useNavigate();
  const isLanding = location.pathname === '/';

  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);

  /* Close settings dropdown on outside click */
  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  /* Emergency gated behind login */
  function handleEmergency(e: React.MouseEvent) {
    if (!user) {
      e.preventDefault();
      navigate('/staff/login');
    }
  }

  /* Settings menu items */
  const SETTINGS_ITEMS = [
    { label: 'Information',       to: '/about',       icon: <Info      className="w-4 h-4" /> },
    { label: 'About',             to: '/about',       icon: <Info      className="w-4 h-4" /> },
    { label: 'Terms of Use',      to: '/terms',       icon: <FileText  className="w-4 h-4" /> },
    { label: 'Privacy Policy',    to: '/privacy',     icon: <Shield    className="w-4 h-4" /> },
    { label: 'Medical Disclaimer',to: '/disclaimer',  icon: <AlertCircle className="w-4 h-4" /> },
    { label: 'FAQs',              to: '/faqs',        icon: <Info      className="w-4 h-4" /> },
  ];

  /* Glass header styles */
  const headerStyle: React.CSSProperties = {
    background: 'rgba(13, 31, 56, 0.72)',
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#f4faf6', color: '#0a1628' }}>
      <SkipToContent />

      {/* ── Sticky glass header ──────────────────────────────────── */}
      <header className="sticky top-0 z-30" style={headerStyle}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[60px] py-2 flex items-center gap-4">

          {/* LEFT: About link */}
          <Link
            to="/about"
            className="inline-flex items-center min-h-[44px] px-4 rounded-lg text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            aria-current={location.pathname === '/about' ? 'page' : undefined}
          >
            About
          </Link>

          {/* CENTER: Logo (flex-1 to push right items to right) */}
          <div className="flex-1 flex justify-center">
            <Link
              to="/"
              aria-label="Government Hospital — go to home page"
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg"
            >
              <Logo size="sm" variant="dark" />
            </Link>
          </div>

          {/* RIGHT: Settings gear + Login */}
          <div className="flex items-center gap-2">

            {/* Settings gear dropdown */}
            <div ref={settingsRef} className="relative">
              <button
                type="button"
                onClick={() => setSettingsOpen(v => !v)}
                className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                aria-label="Settings menu"
                aria-expanded={settingsOpen}
                aria-haspopup="true"
              >
                {settingsOpen
                  ? <X        className="w-5 h-5" aria-hidden="true" />
                  : <Settings className="w-5 h-5" aria-hidden="true" />
                }
              </button>

              {/* Dropdown panel */}
              {settingsOpen && (
                <div
                  className="absolute right-0 top-[calc(100%+8px)] w-56 rounded-xl overflow-hidden shadow-2xl z-50"
                  style={{
                    background: 'rgba(10, 22, 40, 0.92)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    border: '1px solid rgba(255,255,255,0.12)',
                  }}
                  role="menu"
                  aria-label="Settings and information"
                >
                  <div className="px-3 py-2 border-b" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                    <p className="text-xs font-semibold text-white/40 uppercase tracking-wider">Information</p>
                  </div>
                  <ul className="py-1">
                    {SETTINGS_ITEMS.map((item, i) => (
                      <li key={i}>
                        <Link
                          to={item.to}
                          onClick={() => setSettingsOpen(false)}
                          className="flex items-center gap-3 min-h-[44px] px-4 text-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                          role="menuitem"
                        >
                          <span className="text-white/40">{item.icon}</span>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Login button */}
            <Link
              to="/staff/login"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              style={{ background: G_MID, border: `1px solid ${G_ACCENT}` }}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Login
            </Link>
          </div>
        </div>
      </header>

      {/* ── Page content ──────────────────────────────────────────── */}
      <main className="flex-1" id="main-content">
        <Outlet />
      </main>

      {/* ── Minimal footer for non-landing pages ───────────────────── */}
      {!isLanding && (
        <footer style={{ borderTop: '1px solid rgba(13,31,56,0.12)', background: '#f4faf6' }}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
            <span>
              {t('footerCopyright').replace('{year}', String(new Date().getFullYear()))}
            </span>
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Legal links">
              <Link to="/about"      className="min-h-[44px] inline-flex items-center hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">About</Link>
              <Link to="/terms"      className="min-h-[44px] inline-flex items-center hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">{t('footerTerms')}</Link>
              <Link to="/privacy"    className="min-h-[44px] inline-flex items-center hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">{t('footerPrivacy')}</Link>
              <Link to="/disclaimer" className="min-h-[44px] inline-flex items-center hover:text-gray-900 transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">{t('footerDisclaimer')}</Link>
              <Link to="/staff/login" className="min-h-[44px] inline-flex items-center font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 rounded" style={{ color: G_MID }}>Login</Link>
            </nav>
          </div>
        </footer>
      )}

      <CookieBanner />
    </div>
  );
};
