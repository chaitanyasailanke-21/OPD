/**
 * ThemeToggle.tsx — Three-way theme picker: light / dark / system
 * Uses Sun, Moon, and Monitor (Laptop) icons from lucide-react.
 */

import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Monitor, ChevronDown } from 'lucide-react';
import { useTheme, Theme } from '../../context/ThemeContext';

const OPTIONS: { value: Theme; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { value: 'light',  label: 'Light',  Icon: Sun },
  { value: 'dark',   label: 'Dark',   Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
];

export const ThemeToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close on Esc
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const ActiveIcon = resolvedTheme === 'dark' ? Moon : Sun;
  const current = OPTIONS.find(o => o.value === theme) ?? OPTIONS[2];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Theme: ${current.label}`}
        className={[
          'flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] rounded-lg border transition-colors',
          'bg-surface border-border text-text-muted hover:text-text',
          'hover:bg-surface-muted focus-visible:outline-none',
          'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1',
          'focus-visible:ring-offset-surface',
          compact ? 'px-2.5' : 'px-3 text-xs font-medium',
        ].join(' ')}
      >
        <ActiveIcon className="w-4 h-4 shrink-0" />
        {!compact && (
          <>
            <span className="hidden sm:inline">{current.label}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </>
        )}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select theme"
          className={[
            'absolute right-0 mt-1.5 z-50 min-w-[136px]',
            'rounded-xl border border-border bg-surface shadow-lg py-1',
            'animate-in fade-in-0 zoom-in-95 duration-100',
          ].join(' ')}
        >
          {OPTIONS.map(({ value, label, Icon }) => (
            <button
              key={value}
              role="option"
              aria-selected={theme === value}
              onClick={() => { setTheme(value); setOpen(false); }}
              className={[
                'w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:bg-surface-muted',
                theme === value
                  ? 'text-primary bg-surface-muted'
                  : 'text-text-muted hover:text-text hover:bg-surface-muted',
              ].join(' ')}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
              {theme === value && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
