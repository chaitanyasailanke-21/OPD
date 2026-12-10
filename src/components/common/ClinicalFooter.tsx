import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { BRAND } from '../../config/hospital';

interface ClinicalFooterProps {
  tone?: 'light' | 'dark';
  className?: string;
}

export const ClinicalFooter: React.FC<ClinicalFooterProps> = ({
  tone = 'light',
  className = '',
}) => {
  const isDarkTone = tone === 'dark';
  return (
    <footer
      aria-label="Clinical decision support notice"
      className={[
        'border-t px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2',
        isDarkTone
          ? 'border-white/10 bg-[#07152C] text-slate-200'
          : 'border-border bg-surface text-text-muted',
        className,
      ].join(' ')}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-text dark:text-slate-100">
        <ShieldCheck
          className={`w-4 h-4 shrink-0 ${isDarkTone ? 'text-teal-300' : 'text-accent'}`}
          aria-hidden="true"
        />
        <span className={isDarkTone ? 'text-white' : 'text-text'}>
          Decision support only. A clinician decides.
        </span>
      </span>
      <span className={isDarkTone ? 'text-slate-300' : 'text-text-muted'}>
        {BRAND.hospitalName} · Synthetic demo data
      </span>
    </footer>
  );
};
