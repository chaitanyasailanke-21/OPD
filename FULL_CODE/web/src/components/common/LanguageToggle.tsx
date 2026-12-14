/**
 * LanguageToggle — header locale picker supporting English, Telugu, and Hindi
 * with >= 44px touch targets for shared clinical tablets.
 */

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Languages } from 'lucide-react';
import { useLanguage, LOCALE_OPTIONS } from '../../context/LanguageContext';

const HEADER_LOCALE_VALUES = new Set(['en', 'te', 'hi']);

export const LanguageToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { locale, setLocale } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const headerOptions = LOCALE_OPTIONS.filter(o => HEADER_LOCALE_VALUES.has(o.value));
  const current = headerOptions.find(o => o.value === locale) ?? headerOptions[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Language: ${current.label}`}
        className={[
          'flex items-center gap-1.5 min-h-[44px] min-w-[44px] rounded-lg border transition-colors',
          'bg-surface border-border text-text hover:bg-surface-muted',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 focus-visible:ring-offset-surface',
          compact ? 'px-2.5 text-xs font-semibold' : 'px-3 text-xs font-medium',
        ].join(' ')}
      >
        <Languages className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
        {!compact && (
          <>
            <span className="hidden sm:inline">{current.label}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </>
        )}
        {compact && (
          <span className="text-xs font-semibold">{current.value.toUpperCase()}</span>
        )}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select language"
          className={[
            'absolute right-0 mt-1.5 z-50 min-w-[150px]',
            'rounded-xl border border-border bg-surface shadow-lg py-1',
            'animate-in fade-in-0 zoom-in-95 duration-100',
          ].join(' ')}
        >
          {headerOptions.map(opt => (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={locale === opt.value}
              dir={opt.dir}
              onClick={() => { setLocale(opt.value); setOpen(false); }}
              className={[
                'w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:bg-surface-muted',
                locale === opt.value
                  ? 'text-primary bg-surface-muted font-semibold'
                  : 'text-text hover:bg-surface-muted',
              ].join(' ')}
            >
              <span>{opt.label}</span>
              {locale === opt.value && (
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
