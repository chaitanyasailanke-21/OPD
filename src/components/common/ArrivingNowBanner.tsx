/**
 * ArrivingNowBanner — V4 arriving-now alert panel.
 * Auto-appears when any tracked unit reaches status 'nearby' or 'arrived'.
 * Shows Case ID + status only. No PII.
 */
import React, { useState, useEffect } from 'react';
import { Ambulance, X, Bell } from 'lucide-react';
import type { TrackedUnit } from './AmbulanceTracker';

// DEMO: in production this would subscribe to Firestore for real-time updates
const DEMO_NEARBY: TrackedUnit = {
  caseId: 'CASE-B5678',
  status: 'nearby',
  distanceKm: 0.8,
  etaMinutes: 2,
  updatedAt: Date.now(),
};

interface Props {
  onDismiss?: () => void;
}

export const ArrivingNowBanner: React.FC<Props> = ({ onDismiss }) => {
  const [visible, setVisible] = useState(true);
  const unit = DEMO_NEARBY; // In production: driven by Firestore subscription

  useEffect(() => {
    // Auto-dismiss after 2 minutes
    const id = setTimeout(() => setVisible(false), 120_000);
    return () => clearTimeout(id);
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    onDismiss?.();
  }

  const isNearby = unit.status === 'nearby';

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-4 right-4 z-50 w-80 rounded-xl border shadow-lg bg-white dark:bg-slate-800 overflow-hidden"
      style={{ borderColor: isNearby ? '#388E3C' : '#2E7D32' }}
    >
      {/* Coloured top bar */}
      <div className="h-1.5" style={{ background: isNearby ? '#388E3C' : '#2E7D32' }} />

      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ambulance className="w-5 h-5 shrink-0" style={{ color: isNearby ? '#388E3C' : '#2E7D32' }} aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
                {isNearby ? 'Ambulance nearby' : 'Ambulance arrived'}
              </p>
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">{unit.caseId}</p>
            </div>
          </div>
          <button
            onClick={dismiss}
            aria-label="Dismiss notification"
            className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {unit.etaMinutes !== undefined && isNearby && (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            ETA: approx. <strong>{unit.etaMinutes} min</strong> · {unit.distanceKm?.toFixed(1)} km
          </p>
        )}

        <div className="flex gap-2">
          <button
            onClick={dismiss}
            className="flex-1 min-h-[36px] text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]"
          >
            Acknowledge
          </button>
          <a
            href="/staff/triage"
            className="flex-1 min-h-[36px] flex items-center justify-center text-xs font-semibold rounded-lg bg-[#0B5FA5] hover:bg-[#0a4f8a] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] focus-visible:ring-offset-1"
          >
            Open Triage
          </a>
        </div>
      </div>
    </div>
  );
};