/**
 * OfflineIndicator — V10 PWA offline banner.
 * Shows when navigator.onLine is false, with last-cached timestamp.
 * Read-only mode warning: no writes while offline.
 */
import React, { useState, useEffect } from 'react';
import { WifiOff, Clock } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [since, setSince] = useState<number | null>(null);

  useEffect(() => {
    function goOffline() { setOffline(true); setSince(Date.now()); }
    function goOnline()  { setOffline(false); setSince(null); }
    window.addEventListener('offline', goOffline);
    window.addEventListener('online',  goOnline);
    return () => { window.removeEventListener('offline', goOffline); window.removeEventListener('online', goOnline); };
  }, []);

  if (!offline) return null;

  const mins = since ? Math.floor((Date.now() - since) / 60000) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950 dark:border-amber-700 shadow text-sm"
    >
      <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
      <div>
        <span className="font-semibold text-amber-800 dark:text-amber-200">Offline — read-only mode</span>
        {since && (
          <span className="text-amber-600 dark:text-amber-400 ml-2 flex items-center gap-1 text-xs">
            <Clock className="w-3 h-3" aria-hidden="true" />
            {mins < 1 ? 'just now' : `${mins}m ago`} · data may be stale
          </span>
        )}
      </div>
    </div>
  );
};