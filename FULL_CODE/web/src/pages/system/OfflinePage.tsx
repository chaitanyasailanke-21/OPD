import React from 'react';
import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';

export const OfflinePage: React.FC = () => (
  <main className="mx-auto max-w-xl space-y-4 px-4 py-12">
    <div className="flex items-center gap-3">
      <WifiOff className="h-7 w-7 text-text-muted" aria-hidden="true" />
      <h1 className="text-2xl font-semibold text-text">Connection unavailable</h1>
    </div>
    <p className="text-sm text-text-muted">This prototype needs an internet connection for staff data. Reconnect before continuing; it does not store clinical changes offline.</p>
    <p className="rounded-lg border border-border bg-surface p-4 text-sm font-semibold text-text">For a life-threatening emergency, call 108 or 112 first.</p>
    <Link to="/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white">Return home</Link>
  </main>
);
