import React from 'react';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState';

/** Avoid presenting placeholder counts as live hospital measurements. */
export const AnalyticsPage: React.FC = () => (
  <main className="space-y-4">
    <header className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" />
        <h1 className="text-lg font-semibold text-text">Hospital analytics</h1>
      </div>
      <p className="mt-1 text-sm text-text-muted">Operational reports will appear when verified hospital telemetry is connected.</p>
    </header>
    <section className="rounded-lg border border-border bg-surface p-5">
      <EmptyState
        icon={<BarChart3 className="h-8 w-8" />}
        title="No verified operational analytics available"
        description="This page does not show sample counts, simulated throughput, or forecast values. Connect an approved live reporting source to enable analytics."
      />
    </section>
  </main>
);
