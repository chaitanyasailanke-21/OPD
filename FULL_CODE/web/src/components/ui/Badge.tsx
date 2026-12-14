/**
 * Badge — severity and status labels.
 *
 * severity variants: critical | moderate | mild | info | warning | success
 * size: sm | md
 *
 * WCAG AA contrast: each variant uses a light bg with dark text in light mode
 * and a dark bg with light text in dark mode via CSS variable tokens.
 */

import React from 'react';

export type BadgeSeverity =
  | 'critical'
  | 'moderate'
  | 'mild'
  | 'info'
  | 'warning'
  | 'success'
  | 'neutral'
  | 'primary';

interface BadgeProps {
  severity?: BadgeSeverity;
  size?: 'sm' | 'md';
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}

const SEVERITY_CLASSES: Record<BadgeSeverity, string> = {
  critical: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800',
  moderate: 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  mild:     'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800',
  info:     'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  warning:  'bg-yellow-100 text-yellow-900 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800',
  success:  'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800',
  neutral:  'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  primary:  'bg-green-100 text-green-900 border-green-200 dark:bg-green-950 dark:text-green-200 dark:border-green-800',
};

const DOT_CLASSES: Record<BadgeSeverity, string> = {
  critical: 'bg-red-500',
  moderate: 'bg-amber-500',
  mild:     'bg-green-500',
  info:     'bg-slate-500',
  warning:  'bg-yellow-500',
  success:  'bg-emerald-500',
  neutral:  'bg-slate-400',
  primary:  'bg-green-700',
};

const SIZE_CLASSES = {
  sm: 'px-1.5 py-0.5 text-xs',
  md: 'px-2 py-0.5 text-xs',
};

export const Badge: React.FC<BadgeProps> = ({
  severity = 'neutral',
  size = 'md',
  dot = false,
  className = '',
  children,
}) => (
  <span
    className={[
      'inline-flex items-center gap-1 font-semibold rounded border leading-none',
      SEVERITY_CLASSES[severity],
      SIZE_CLASSES[size],
      className,
    ].join(' ')}
  >
    {dot && (
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_CLASSES[severity]}`}
        aria-hidden="true"
      />
    )}
    {children}
  </span>
);

export const TRIAGE_LEVEL_META: Record<
  1 | 2 | 3 | 4 | 5,
  {
    code: string;
    word: string;
    label: string;
    classes: string;
    borderAccent: string;
    heroClasses: string;
  }
> = {
  1: {
    code: 'L1',
    word: 'Resuscitation',
    label: 'L1 Resuscitation',
    classes: 'bg-[#B91C1C] text-white border-[#991B1B]',
    borderAccent: 'border-l-[#B91C1C]',
    heroClasses: 'bg-[#B91C1C] text-white border-[#991B1B]',
  },
  2: {
    code: 'L2',
    word: 'Emergent',
    label: 'L2 Emergent',
    classes: 'bg-[#C2410C] text-white border-[#9A3412]',
    borderAccent: 'border-l-[#C2410C]',
    heroClasses: 'bg-[#C2410C] text-white border-[#9A3412]',
  },
  3: {
    code: 'L3',
    word: 'Urgent',
    label: 'L3 Urgent',
    classes: 'bg-[#FACC15] text-[#12263F] border-[#EAB308]',
    borderAccent: 'border-l-[#CA8A04]',
    heroClasses: 'bg-[#FACC15] text-[#12263F] border-[#EAB308]',
  },
  4: {
    code: 'L4',
    word: 'Less urgent',
    label: 'L4 Less urgent',
    classes: 'bg-[#15803D] text-white border-[#166534]',
    borderAccent: 'border-l-[#15803D]',
    heroClasses: 'bg-[#15803D] text-white border-[#166534]',
  },
  5: {
    code: 'L5',
    word: 'Non-urgent',
    label: 'L5 Non-urgent',
    classes: 'bg-[#0B5FA5] text-white border-[#084B83]',
    borderAccent: 'border-l-[#0B5FA5]',
    heroClasses: 'bg-[#0B5FA5] text-white border-[#084B83]',
  },
};

/** Priority badge L1–L5 for clinical triage — always renders level number + word */
export const PriorityBadge: React.FC<{ priority: 1 | 2 | 3 | 4 | 5; className?: string }> = ({
  priority,
  className = '',
}) => {
  const item = TRIAGE_LEVEL_META[priority] ?? TRIAGE_LEVEL_META[3];
  return (
    <span
      className={[
        'inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded border leading-none whitespace-nowrap',
        item.classes,
        className,
      ].join(' ')}
    >
      <span>{item.label}</span>
    </span>
  );
};
