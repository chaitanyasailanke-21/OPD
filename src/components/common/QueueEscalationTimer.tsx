/**
 * QueueEscalationTimer — V5 fair-queue visual timer.
 * Shows time-in-queue per patient with escalation color coding.
 * L1/L2 patients waiting >15min get amber warning; >30min get red alert.
 * L3+ patients waiting >60min get amber; >90min red.
 * Advisory only — a clinician makes all decisions.
 */
import React, { useState, useEffect } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';

export interface QueueEntry {
  id: string;
  caseId: string;
  priority: 1 | 2 | 3 | 4 | 5;
  waitingSince: number; // ms timestamp
}

type EscalationLevel = 'normal' | 'warn' | 'alert';

function getEscalation(priority: number, waitMs: number): EscalationLevel {
  const mins = waitMs / 60000;
  if (priority <= 2) {
    if (mins > 30) return 'alert';
    if (mins > 15) return 'warn';
  } else {
    if (mins > 90) return 'alert';
    if (mins > 60) return 'warn';
  }
  return 'normal';
}

const ESC_COLORS: Record<EscalationLevel, { bg: string; text: string; border: string }> = {
  normal: { bg: 'transparent', text: '#475569', border: '#E2E8F0' },
  warn:   { bg: '#FFF7ED',     text: '#C2410C', border: '#FED7AA' },
  alert:  { bg: '#FEF2F2',     text: '#B91C1C', border: '#FECACA' },
};

const PRIORITY_COLORS: Record<number, string> = {
  1: '#D32F2F', 2: '#F57C00', 3: '#FBC02D', 4: '#388E3C', 5: '#1976D2',
};

function formatWait(ms: number): string {
  const totalSecs = Math.floor(ms / 1000);
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, '0')}s`;
  return `${s}s`;
}

// DEMO entries
const DEMO_QUEUE: QueueEntry[] = [
  { id: 'q1', caseId: 'CASE-001', priority: 1, waitingSince: Date.now() - 12 * 60 * 1000 },
  { id: 'q2', caseId: 'CASE-002', priority: 2, waitingSince: Date.now() - 32 * 60 * 1000 },
  { id: 'q3', caseId: 'CASE-003', priority: 3, waitingSince: Date.now() - 75 * 60 * 1000 },
  { id: 'q4', caseId: 'CASE-004', priority: 4, waitingSince: Date.now() - 20 * 60 * 1000 },
];

interface Props { entries?: QueueEntry[]; }

export const QueueEscalationTimer: React.FC<Props> = ({ entries = DEMO_QUEUE }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <section aria-label="Queue escalation timers">
      <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
        <Clock className="w-4 h-4" aria-hidden="true" />
        Wait Times
        <span className="ml-auto text-xs font-normal text-slate-400">advisory only</span>
      </h2>
      <ul className="space-y-2" aria-live="polite" aria-atomic="false">
        {entries.map(entry => {
          const waitMs = now - entry.waitingSince;
          const esc = getEscalation(entry.priority, waitMs);
          const col = ESC_COLORS[esc];
          return (
            <li
              key={entry.id}
              className="rounded-lg border px-4 py-3 flex items-center justify-between gap-3"
              style={{ background: col.bg, borderColor: col.border }}
              aria-label={`Case ${entry.caseId}, priority ${entry.priority}, waiting ${formatWait(waitMs)}${esc !== 'normal' ? ', escalation: ' + esc : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                  style={{ background: PRIORITY_COLORS[entry.priority] }}
                  aria-hidden="true"
                >
                  L{entry.priority}
                </span>
                <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{entry.caseId}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {esc !== 'normal' && <AlertTriangle className="w-4 h-4" style={{ color: col.text }} aria-hidden="true" />}
                <span className="text-sm font-semibold tabular-nums" style={{ color: col.text }}>
                  {formatWait(waitMs)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-slate-400 mt-2">Escalation thresholds: L1/L2 &gt;15min warn, &gt;30min alert · L3+ &gt;60min warn, &gt;90min alert</p>
    </section>
  );
};