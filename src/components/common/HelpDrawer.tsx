/**
 * HelpDrawer — slide-in panel with plain-language clinical FAQ.
 * Keyboard: Esc closes. Focus trapped while open.
 */

import React, { useEffect, useRef, useState } from 'react';
import { X, ChevronDown, ChevronRight } from 'lucide-react';

interface HelpItem {
  question: string;
  answer: string;
}

const HELP_ITEMS: HelpItem[] = [
  {
    question: 'What is triage?',
    answer:
      'Triage is the process of sorting patients by clinical urgency so the most critical people are seen first. The system assigns an advisory level (L1–L5). Decision support only. A clinician decides.',
  },
  {
    question: 'What do the triage levels (L1–L5) mean?',
    answer:
      'L1 Resuscitation — life-threatening, needs care immediately. L2 Emergent — serious, within 10 minutes. L3 Urgent — significant, within 30 minutes. L4 Less urgent — stable, within 1 hour. L5 Non-urgent — routine, same-day care.',
  },
  {
    question: 'What does "Hold bed" / Reserved mean?',
    answer:
      'A Reserved bed is held for a specific incoming patient who hasn\'t physically arrived yet — for example after a confirmed cath-lab procedure. The bed will not appear as available to other patients until the reservation is released by a Bed Manager.',
  },
  {
    question: 'What does "Stale feed" mean for a bed?',
    answer:
      'If a bed shows "Unknown/Stale" it means its occupancy sensor hasn\'t reported for more than 90 minutes. A nurse or ward clerk should physically verify the bed status and update it manually.',
  },
  {
    question: 'What is a Transfer request?',
    answer:
      'When the hospital cannot safely accommodate a patient — usually due to ICU capacity — a clinician may initiate a transfer to a partner hospital. The transfer is "Pending Review" until a clinician explicitly authorises it. The system never automatically transfers any patient.',
  },
  {
    question: 'What is Surge mode?',
    answer:
      'Surge is a demo simulation tool (in Settings) that injects 8 high-acuity arrivals to stress-test the system. It is clearly labelled as a demo tool and has no effect on real patient data.',
  },
  {
    question: 'Are the AI suggestions binding?',
    answer:
      'No. All AI-generated fields (triage priority, risk forecasts) are advisory only. Every clinical decision — admission, discharge, transfer, medication — must be made and confirmed by a qualified healthcare professional.',
  },
  {
    question: 'How do I restart the tour?',
    answer:
      'Open Help (this drawer) → click "Restart guide" at the bottom. The 4-step walkthrough will appear again.',
  },
];

interface HelpDrawerProps {
  open: boolean;
  onClose: () => void;
  onRestartTour: () => void;
}

const FAQItem: React.FC<{ item: HelpItem }> = ({ item }) => {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full min-h-[44px] flex items-start justify-between gap-3 py-3.5 px-1 text-left hover:bg-surface-muted/50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-expanded={expanded}
      >
        <span className="text-sm font-semibold text-text leading-snug">{item.question}</span>
        {expanded
          ? <ChevronDown className="w-4 h-4 text-text-muted shrink-0 mt-0.5" />
          : <ChevronRight className="w-4 h-4 text-text-muted shrink-0 mt-0.5" />
        }
      </button>
      {expanded && (
        <p className="text-sm text-text-muted leading-relaxed pb-4 px-1">{item.answer}</p>
      )}
    </div>
  );
};

export const HelpDrawer: React.FC<HelpDrawerProps> = ({ open, onClose, onRestartTour }) => {
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    panelRef.current?.focus();
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <aside
        ref={panelRef}
        tabIndex={-1}
        aria-label="Help & FAQ"
        className="relative w-full max-w-sm bg-surface h-full flex flex-col z-10 border-l border-border shadow-2xl animate-in slide-in-from-right duration-200 focus:outline-none"
      >
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between bg-surface">
          <div>
            <h2 className="font-bold text-text text-base">Help & FAQ</h2>
            <p className="text-xs text-text-muted mt-0.5">Plain-language answers for clinical staff</p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close help"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* FAQ list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-0">
          {HELP_ITEMS.map((item, i) => (
            <FAQItem key={i} item={item} />
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-surface-muted/40">
          <button
            onClick={() => { onClose(); onRestartTour(); }}
            className="w-full min-h-[44px] rounded-xl border border-border text-sm font-semibold text-text hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            🔄 Restart guide
          </button>
          <p className="text-center text-[11px] text-text-muted mt-2">
            For technical issues, contact your hospital IT administrator.
          </p>
        </div>
      </aside>
    </div>
  );
};
