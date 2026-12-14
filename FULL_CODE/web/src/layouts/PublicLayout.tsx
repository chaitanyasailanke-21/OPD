/**
 * PublicLayout — W5.2 full nav, W7.1 green brand colour.
 */
import React, { useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import { Menu, X, LogIn, Moon, Sun } from "lucide-react";
import { Logo } from "../components/brand/Logo";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { SkipToContent } from "../components/common/SkipToContent";
import { CookieBanner } from "../components/common/CookieBanner";

const NAV_LINKS = [
  { label: "About",       to: "/about"       },
  { label: "FAQs",        to: "/faqs"        },
  { label: "Contact",     to: "/contact"     },
  { label: "Emergency",   to: "/arriving"   },
];

const BRAND = "#14532D";

export const PublicLayout: React.FC = () => {
  const { t } = useLanguage();
  const { toggleTheme, resolvedTheme } = useTheme();
  const location = useLocation();
  const isLanding = location.pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkCls = (to: string) =>
    `inline-flex items-center min-h-[44px] px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg ${
      location.pathname === to ? "text-white bg-white/15" : "text-white/80 hover:text-white hover:bg-white/10"
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4faf6] dark:bg-slate-900 text-[#202720] dark:text-slate-100">
      <SkipToContent />

      {/* Header */}
      <header
        className="sticky top-0 z-30 border-b border-white/10"
        style={{ background: BRAND }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[60px] flex items-center gap-4">

          {/* Logo */}
          <Link to="/" aria-label="Government Hospital — home" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg">
            <Logo size="sm" variant="dark" />
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1 flex-1" aria-label="Main navigation">
            {NAV_LINKS.map(l => (
              <Link key={l.to} to={l.to} className={navLinkCls(l.to)} aria-current={location.pathname === l.to ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            {resolvedTheme === "dark" ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
          </button>

          {/* Staff login */}
          <Link
            to="/staff/login"
            className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ml-auto"
            style={{ background: BRAND, border: "1px solid #2d6b4a" }}
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            Staff login
          </Link>

          {/* Mobile hamburger */}
          <button
            className="md:hidden ml-auto inline-flex items-center justify-center w-11 h-11 rounded-lg text-white/80 hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            onClick={() => setMobileOpen(v => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/10 px-4 py-3 flex flex-col gap-1" style={{ background: BRAND }}>
            {NAV_LINKS.map(l => (
              <Link key={l.to} to={l.to} onClick={() => setMobileOpen(false)}
                className="min-h-[44px] flex items-center px-3 rounded-lg text-sm font-medium text-white/80 hover:text-white hover:bg-white/10 transition-colors">
                {l.label}
              </Link>
            ))}
            <Link to="/staff/login" onClick={() => setMobileOpen(false)}
              className="min-h-[44px] flex items-center justify-center gap-2 px-3 rounded-lg text-sm font-semibold text-white mt-1 transition-colors"
              style={{ background: BRAND }}>
              <LogIn className="w-4 h-4" /> Staff login
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1" id="main-content">
        <Outlet />
      </main>

      {!isLanding && (
        <footer className="border-t border-slate-200 dark:border-slate-700 bg-[#f4faf6] dark:bg-slate-900">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>{t("footerCopyright").replace("{year}", String(new Date().getFullYear()))}</span>
            <nav className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Legal links">
              <Link to="/about"      className="min-h-[44px] inline-flex items-center hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">About</Link>
              <Link to="/terms"      className="min-h-[44px] inline-flex items-center hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">{t("footerTerms")}</Link>
              <Link to="/privacy"    className="min-h-[44px] inline-flex items-center hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">{t("footerPrivacy")}</Link>
              <Link to="/disclaimer" className="min-h-[44px] inline-flex items-center hover:text-slate-900 dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 rounded">{t("footerDisclaimer")}</Link>
              <span className="font-semibold text-slate-700 dark:text-slate-300">Emergency: 108 or 112</span>
            </nav>
          </div>
        </footer>
      )}

      <CookieBanner />
    </div>
  );
};
