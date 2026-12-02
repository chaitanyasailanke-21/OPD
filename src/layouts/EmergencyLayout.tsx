/**
 * EmergencyLayout — minimal, high-contrast, big-text layout.
 * No sidebar, no navigation clutter.
 * Used for /emergency route.
 *
 * Wraps in LanguageProvider so EmergencyPage can call useLanguage() / t().
 */

import React from 'react';
import { Outlet, Link } from 'react-router-dom';
import { PhoneCall, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { ClinicalFooter } from '../components/common/ClinicalFooter';

export const EmergencyLayout: React.FC = () => {
  useLanguage();
  const phone = import.meta.env.VITE_EMERGENCY_PHONE as string | undefined;

  return (
    <div className="min-h-screen bg-[#0D2346] text-white flex flex-col">
      {/* Minimal top bar */}
      <header className="px-4 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-white/10">
        <Link
          to="/"
          className="flex items-center gap-2 min-h-[44px] text-sm text-white/80 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg px-3 py-2"
          aria-label="Go back to home page"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </Link>

        <div className="flex items-center gap-2">
          <LanguageToggle compact />

          {phone && (
            <a
              href={`tel:${phone}`}
              className={[
                'inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl',
                'bg-danger text-white font-bold text-sm',
                'hover:opacity-90 transition-opacity',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40',
              ].join(' ')}
              aria-label={`Call emergency line: ${phone}`}
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              {phone}
            </a>
          )}
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 px-4 sm:px-6 py-8" id="main-content">
        <Outlet />
      </main>

      <ClinicalFooter tone="dark" />
    </div>
  );
};
