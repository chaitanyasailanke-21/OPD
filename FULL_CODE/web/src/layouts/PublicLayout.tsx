/**
 * PublicLayout — W5.2 full nav, W7.1 green brand colour.
 */
import React, { useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import { Menu, X, Moon, Sun, Hospital } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { SkipToContent } from "../components/common/SkipToContent";
import { CookieBanner } from "../components/common/CookieBanner";

const NAV_LINKS = [
  { label: "About",       to: "/about"       },
  { label: "FAQs",        to: "/faqs"        },
  { label: "Contact",     to: "/contact"     },
  { label: "Emergency",   to: "/arriving"    },
];

const FOOTER_LINKS = [
  { label: "About", to: "/about" },
  { label: "FAQs", to: "/faqs" },
  { label: "Contact", to: "/contact" },
  { label: "Terms", to: "/terms" },
  { label: "Privacy", to: "/privacy" },
  { label: "Disclaimer", to: "/disclaimer" },
  { label: "Waiting Display", to: "/display" },
];

export const PublicLayout: React.FC = () => {
  const { toggleTheme, resolvedTheme } = useTheme();
  const location = useLocation();
  const isLanding = location.pathname === "/";
  const isAbout = location.pathname === "/about";
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkCls = (to: string) =>
    `inline-flex min-h-[44px] items-center rounded px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:focus-visible:ring-[#4ADE80] ${
      location.pathname === to ? "bg-[#DCFCE7] text-[#14532D] dark:bg-[#14532D] dark:text-[#DCFCE7]" : "text-[#111827] hover:bg-[#F8F9FA] dark:text-[#F3F4F6] dark:hover:bg-[#1E2220]"
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F6] text-[#111827] dark:bg-[#111312] dark:text-[#F3F4F6]">
      <SkipToContent />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#D1D5DB] bg-white dark:border-[#2E3330] dark:bg-[#181B19]">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-6">

          {/* Logo */}
          <Link to="/" aria-label="Chandrapuri Government Hospital — home" className="flex shrink-0 items-center gap-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:focus-visible:ring-[#4ADE80]">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded bg-[#14532D] text-white dark:bg-[#14532D]">
              <Hospital className="h-[22px] w-[22px]" aria-hidden="true" />
            </span>
            <span style={{ fontFamily: 'Poppins, sans-serif' }} className="text-sm font-semibold leading-6 text-[#111827] dark:text-[#F3F4F6]">Chandrapuri Government Hospital</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden flex-1 items-center justify-end gap-1 md:flex" aria-label="Public navigation">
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
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] transition-colors hover:bg-[#F8F9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:border-[#2E3330] dark:bg-[#181B19] dark:text-[#F3F4F6] dark:hover:bg-[#242826] dark:focus-visible:ring-[#4ADE80]"
          >
            {resolvedTheme === "dark" ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
          </button>

          {/* Staff login */}
          <Link
            to="/staff/login"
            className="ml-1 hidden min-h-11 items-center justify-center rounded border border-[#D1D5DB] bg-white px-4 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#F8F9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:border-[#2E3330] dark:bg-[#181B19] dark:text-[#F3F4F6] dark:hover:bg-[#242826] dark:focus-visible:ring-[#4ADE80] md:inline-flex"
          >
            Staff login
          </Link>

          {/* Mobile hamburger */}
          <button
            className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded text-[#111827] hover:bg-[#F8F9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#F3F4F6] dark:hover:bg-[#242826] dark:focus-visible:ring-[#4ADE80] md:hidden"
            onClick={() => setMobileOpen(v => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="flex flex-col gap-1 border-t border-[#D1D5DB] bg-white px-6 py-3 dark:border-[#2E3330] dark:bg-[#181B19] md:hidden">
            {NAV_LINKS.map(l => (
              <Link key={l.to} to={l.to} onClick={() => setMobileOpen(false)}
                className="flex min-h-11 items-center rounded px-3 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F8F9FA] dark:text-[#F3F4F6] dark:hover:bg-[#242826]">
                {l.label}
              </Link>
            ))}
            <Link to="/staff/login" onClick={() => setMobileOpen(false)}
              className="mt-1 flex min-h-11 items-center justify-center rounded border border-[#D1D5DB] px-3 text-sm font-semibold text-[#111827] transition-colors hover:bg-[#F8F9FA] dark:border-[#2E3330] dark:text-[#F3F4F6] dark:hover:bg-[#242826]">
              Staff login
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1" id="main-content">
        <Outlet />
      </main>

      {!isLanding && (
        <footer className="border-t border-[#D1D5DB] bg-white dark:border-[#2E3330] dark:bg-[#181B19]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6">
            <p className="text-xs leading-4 text-[#4B5563] dark:text-[#9CA3AF]">Chandrapuri Government Hospital TriageIQ · Decision support only. A clinician decides.</p>
            <nav className="flex flex-wrap items-center gap-4" aria-label="Footer navigation">
              {FOOTER_LINKS.map(link => (
                <Link key={link.to} to={link.to} className="text-xs leading-4 text-[#14532D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] dark:text-[#4ADE80] dark:focus-visible:ring-[#4ADE80]">{link.label}</Link>
              ))}
            </nav>
          </div>
        </footer>
      )}

      {/* The supplied home reference has no cookie overlay; retain consent UI on other public routes. */}
      {!isLanding && !isAbout && <CookieBanner />}
    </div>
  );
};
