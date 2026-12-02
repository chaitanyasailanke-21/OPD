/**
 * CoachMarkTour — 4-step first-time guide for staff.
 *
 * Steps: Home (Command Centre), Emergency Board (Triage), Beds, Help
 * Shown once (localStorage key "aims-tour-done"), restartable via Help menu.
 * Keyboard: Tab to Next, Esc to skip.
 * Respects prefers-reduced-motion by disabling transitions.
 */

import React, { useEffect, useState } from 'react';
import { X, ArrowRight, CheckCircle2 } from 'lucide-react';

export const TOUR_STORAGE_KEY = 'aims-tour-done';

interface Step {
  title: string;
  description: string;
  icon: string;
}

const STEPS: Step[] = [
  {
    icon: '🏠',
    title: 'Command Centre',
    description:
      'Your home screen shows live occupancy, alert rail, inflow chart and queue snapshot. Everything urgent surfaces here first.',
  },
  {
    icon: '🚨',
    title: 'Emergency Board (Triage)',
    description:
      'Register new arrivals and review AI-advisory priority scores. The system suggests — a qualified clinician always confirms before any clinical action is taken.',
  },
  {
    icon: '🛏️',
    title: 'Bed Board & Bed Finder',
    description:
      'See real-time ward occupancy. Use Bed Finder to match patient care-level needs to available beds, or request a partner-hospital transfer when local capacity is strained.',
  },
  {
    icon: '❓',
    title: 'Help & Settings',
    description:
      'Open Help any time for plain-language answers. Settings hosts demo tools — Trigger Surge and Reset — so the header stays clean during real operations.',
  },
];

interface CoachMarkTourProps {
  onDone: () => void;
}

export const CoachMarkTour: React.FC<CoachMarkTourProps> = ({ onDone }) => {
  const [step, setStep] = useState(0);
  const isLast = step === STEPS.length - 1;
  const current = STEPS[step];

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    localStorage.setItem(TOUR_STORAGE_KEY, '1');
    onDone();
  };

  const next = () => {
    if (isLast) {
      finish();
    } else {
      setStep(s => s + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome guide"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/60 dark:bg-slate-950/80"
        aria-hidden="true"
        onClick={finish}
      />

      {/* Card */}
      <div
        className={[
          'relative z-10 w-full max-w-md bg-surface border border-border rounded-2xl shadow-2xl p-6',
          prefersReduced ? '' : 'animate-in zoom-in-95 duration-200',
        ].join(' ')}
      >
        {/* Close */}
        <button
          type="button"
          onClick={finish}
          className="absolute top-3 right-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          aria-label="Skip tour"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Step indicator */}
        <div className="flex items-center gap-1.5 mb-5 pr-12">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={[
                'h-1.5 rounded-full transition-all',
                i < step ? 'bg-primary w-5' : i === step ? 'bg-primary w-8' : 'bg-border w-5',
              ].join(' ')}
              aria-hidden="true"
            />
          ))}
          <span className="ml-auto text-xs text-text-muted font-medium">
            {step + 1} / {STEPS.length}
          </span>
        </div>

        {/* Icon */}
        <div className="text-4xl mb-3" aria-hidden="true">{current.icon}</div>

        {/* Content */}
        <h2 className="text-lg font-bold text-text mb-2">{current.title}</h2>
        <p className="text-sm text-text-muted leading-relaxed mb-6">{current.description}</p>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={finish}
            className="min-h-[44px] px-3 text-xs text-text-muted hover:text-text underline underline-offset-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg cursor-pointer"
          >
            Skip tour
          </button>
          <button
            type="button"
            onClick={next}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-primary text-primary-contrast text-sm font-semibold hover:bg-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface cursor-pointer"
            autoFocus
          >
            {isLast ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Get started
              </>
            ) : (
              <>
                Next
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
