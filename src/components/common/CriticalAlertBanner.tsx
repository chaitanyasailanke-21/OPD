/**
 * CriticalAlertBanner — V9 real-time critical alert overlay.
 * Shown when a L1/L2 alert fires. Respects prefers-reduced-motion.
 * Auto-dismisses after 60 seconds unless acknowledged.
 */
import React, { useState, useEffect } from 'react';
import { AlertTriangle, X, Bell } from 'lucide-react';

export interface CriticalAlert {
  id: string;
  message: string;
  severity: 'critical' | 'high';
  timestamp: number;
  source?: string;
}

// DEMO — in production driven by Firestore alerts subscription
const DEMO_ALERT: CriticalAlert = {
  id: 'alert-001',
  message: 'L1 patient in queue — awaiting triage assessment',
  severity: 'critical',
  timestamp: Date.now(),
  source: 'Triage',
};

interface Props {
  alert?: CriticalAlert;
  onDismiss?: (id: string) => void;
}

export const CriticalAlertBanner: React.FC<Props> = ({
  alert = DEMO_ALERT,
  onDismiss,
}) => {
  const [visible, setVisible] = useState(true);
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const id = setTimeout(() => setVisible(false), 60_000);
    return () => clearTimeout(id);
  }, [alert.id]);

  if (!visible) return null;

  const isCritical = alert.severity === 'critical';

  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      className={`fixed top-4 right-4 z-50 w-80 rounded-xl border shadow-lg bg-white dark:bg-slate-800 overflow-hidden ${!prefersReduced ? 'animate-in slide-in-from-right-5 duration-200' : ''}`}
      style={{ borderColor: isCritical ? '#D32F2F' : '#F57C00' }}
    >
      <div className="h-1.5" style={{ background: isCritical ? '#D32F2F' : '#F57C00' }} />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" style={{ color: isCritical ? '#D32F2F' : '#F57C00' }} aria-hidden="true" />
            <div>
              <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                {isCritical ? 'Critical Alert' : 'High Priority Alert'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{alert.message}</p>
              {alert.source && <p className="text-xs text-slate-400 mt-0.5">Source: {alert.source}</p>}
            </div>
          </div>
          <button
            onClick={() => { setVisible(false); onDismiss?.(alert.id); }}
            aria-label="Dismiss alert"
            className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-slate-400 mt-3 text-right">Auto-dismisses in 60s · Advisory only</p>
      </div>
    </div>
  );
};