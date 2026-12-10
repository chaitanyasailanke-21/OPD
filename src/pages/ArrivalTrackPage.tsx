/**
 * ArrivalTrackPage — /arrive/:token
 * Public PIN-protected page for patients/family to track ambulance arrival status.
 * URL contains an opaque token; a 6-digit PIN must be entered to view status.
 * No patient PII is shown — only case ID, status, and ETA.
 */
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Shield, ArrowLeft, Clock } from 'lucide-react';

type ArrivalStatus = 'dispatched' | 'en_route' | 'nearby' | 'arrived' | 'unknown';

interface ArrivalInfo {
  caseId: string;
  status: ArrivalStatus;
  etaMinutes?: number;
  updatedAt: string;
}

const STATUS_LABEL: Record<ArrivalStatus, string> = {
  dispatched: 'Ambulance dispatched',
  en_route: 'Ambulance on the way',
  nearby: 'Ambulance nearby (< 5 min)',
  arrived: 'Arrived at hospital',
  unknown: 'Status unavailable',
};

const STATUS_COLOR: Record<ArrivalStatus, string> = {
  dispatched: '#1976D2',
  en_route: '#F57C00',
  nearby: '#388E3C',
  arrived: '#2E7D32',
  unknown: '#8A94A0',
};

function mockLookup(token: string, pin: string): ArrivalInfo | null {
  // DEMO: any 6-digit PIN unlocks a demo record keyed by token prefix
  if (!/^\d{6}$/.test(pin)) return null;
  const statuses: ArrivalStatus[] = ['dispatched', 'en_route', 'nearby', 'arrived'];
  const idx = (token.charCodeAt(0) + token.charCodeAt(1)) % statuses.length;
  return {
    caseId: `CASE-${token.substring(0, 6).toUpperCase()}`,
    status: statuses[idx],
    etaMinutes: idx < 2 ? 8 - idx * 3 : undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function ArrivalTrackPage() {
  const { token } = useParams<{ token: string }>();
  const [pin, setPin] = useState('');
  const [info, setInfo] = useState<ArrivalInfo | null>(null);
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);

  useEffect(() => { document.title = 'Arrival Status — Government Hospital TriageIQ'; }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (attempts >= 5) return;
    const result = mockLookup(token ?? '', pin);
    if (!result) {
      setAttempts(a => a + 1);
      setError(attempts >= 4 ? 'Too many incorrect attempts. Try again later.' : 'Incorrect PIN. Please try again.');
      return;
    }
    setError('');
    setInfo(result);
  }

  const locked = attempts >= 5;
  const color = info ? STATUS_COLOR[info.status] : '#0B5FA5';

  return (
    <main id="main-content" className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-8 space-y-6 shadow-sm">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400">
          <ArrowLeft className="w-3 h-3" /> Government Hospital
        </Link>

        <div className="text-center space-y-1">
          <Shield className="w-10 h-10 mx-auto" style={{ color: '#0B5FA5' }} aria-hidden="true" />
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Arrival Status</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Enter the 6-digit PIN you received</p>
        </div>

        {!info ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="arrival-pin" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                PIN <span className="text-red-500" aria-hidden="true">*</span>
              </label>
              <input
                id="arrival-pin"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={pin}
                onChange={e => setPin(e.target.value.replace(/\D/g, '').substring(0, 6))}
                disabled={locked}
                aria-required="true"
                aria-describedby={error ? 'pin-error' : undefined}
                className="w-full min-h-[44px] border border-slate-300 dark:border-slate-600 rounded-lg px-4 text-center text-xl tracking-[0.5em] bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]"
                placeholder="••••••"
              />
              {error && <p id="pin-error" role="alert" className="text-red-500 text-xs mt-1 text-center">{error}</p>}
            </div>
            <button
              type="submit"
              disabled={locked || pin.length < 6}
              className="w-full min-h-[44px] bg-[#0B5FA5] hover:bg-[#0a4f8a] disabled:opacity-50 text-white font-semibold rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] focus-visible:ring-offset-2"
            >
              View Status
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border p-4 text-center space-y-2" style={{ borderColor: color }}>
              <p className="text-xs text-slate-500 dark:text-slate-400">Case ID</p>
              <p className="font-mono font-bold text-slate-900 dark:text-slate-100">{info.caseId}</p>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold text-white" style={{ background: color }}>
                {info.status === 'en_route' && <Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                {STATUS_LABEL[info.status]}
              </div>
              {info.etaMinutes !== undefined && (
                <p className="text-sm text-slate-600 dark:text-slate-300">ETA: approx. <strong>{info.etaMinutes} min</strong></p>
              )}
              <p className="text-xs text-slate-400">Updated: {new Date(info.updatedAt).toLocaleTimeString()}</p>
            </div>
            <p className="text-xs text-slate-400 text-center">
              For emergencies call <strong>108</strong> or <strong>112</strong>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}