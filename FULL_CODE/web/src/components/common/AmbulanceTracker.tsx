/**
 * AmbulanceTracker — V3 live driver location panel.
 * Shows Case ID + distance only. No patient name, MRN, age, or place names.
 * Integrates into OverviewPage and the arriving-now modal.
 */
import React, { useState, useEffect } from 'react';
import { Ambulance, Navigation, Clock } from 'lucide-react';

export interface TrackedUnit {
  caseId: string;
  status: 'dispatched' | 'en_route' | 'nearby' | 'arrived';
  distanceKm?: number;
  etaMinutes?: number;
  updatedAt: number; // ms timestamp
}

// Live data is provided by the Supabase-backed parent.

const STATUS_COLOR: Record<TrackedUnit['status'], string> = {
  dispatched: '#1976D2',
  en_route:   '#F57C00',
  nearby:     '#388E3C',
  arrived:    '#2E7D32',
};

const STATUS_LABEL: Record<TrackedUnit['status'], string> = {
  dispatched: 'Dispatched',
  en_route:   'En route',
  nearby:     'Nearby',
  arrived:    'Arrived',
};

function timeAgo(ms: number): string {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60) return `${s}s ago`;
  return `${Math.floor(s / 60)}m ago`;
}

interface Props { compact?: boolean; }

export const AmbulanceTracker: React.FC<Props> = ({ compact = false }) => {
  const [units, setUnits] = useState<TrackedUnit[]>([]);
  const [tick, setTick] = useState(0);

  // Refresh tick every 15s to update "time ago" display
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 15000);
    return () => clearInterval(id);
  }, []);

  if (compact) {
    const active = units.filter(u => u.status !== 'arrived');
    return (
      <div className="flex items-center gap-2 text-sm">
        <Ambulance className="w-4 h-4 shrink-0" style={{ color: '#F57C00' }} aria-hidden="true" />
        <span className="text-slate-600 dark:text-slate-300">{active.length} unit{active.length !== 1 ? 's' : ''} en route</span>
      </div>
    );
  }

  return (
    <section aria-label="Live ambulance tracker">
      <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-2">
        <Ambulance className="w-4 h-4" aria-hidden="true" />
        Ambulance Tracker
        
      </h2>
      <ul className="space-y-2" aria-live="polite">
        {units.map(u => (
          <li
            key={u.caseId}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-2 h-2 rounded-full shrink-0 animate-pulse" style={{ background: STATUS_COLOR[u.status] }} aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{u.caseId}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{timeAgo(u.updatedAt)}</p>
              </div>
            </div>
            <div className="text-right shrink-0 space-y-0.5">
              <span className="inline-block text-xs font-semibold text-white px-2 py-0.5 rounded-full" style={{ background: STATUS_COLOR[u.status] }}>
                {STATUS_LABEL[u.status]}
              </span>
              {u.distanceKm !== undefined && (
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                  <Navigation className="w-3 h-3" aria-hidden="true" /> {u.distanceKm.toFixed(1)} km
                </p>
              )}
              {u.etaMinutes !== undefined && (
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1">
                  <Clock className="w-3 h-3" aria-hidden="true" /> ~{u.etaMinutes} min
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
