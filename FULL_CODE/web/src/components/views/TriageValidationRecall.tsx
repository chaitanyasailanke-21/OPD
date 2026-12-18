import metrics from '../../data/triage-validation-metrics.json';

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

export function TriageValidationRecall() {
  return (
    <section aria-labelledby="triage-validation-recall" className="rounded-lg border border-border bg-surface p-4 shadow-xs" data-testid="triage-validation-recall">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="triage-validation-recall" className="text-sm font-bold text-text">Emergency recall · canonical engine validation</h3>
        <span className="text-xs text-text-muted">{metrics.validationPeriod} · synthetic holdout</span>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-border bg-surface-muted p-3">
          <p className="text-xs text-text-muted">Strict emergency recall</p>
          <p className="mt-1 text-2xl font-black text-text">{percent(metrics.strictLevel12EmergencyRecall)}</p>
          <p className="mt-1 text-xs text-text-muted">Only explicit Level 1 or 2 predictions</p>
        </div>
        <div className="rounded-md border border-border bg-surface-muted p-3">
          <p className="text-xs text-text-muted">Official scorer recall</p>
          <p className="mt-1 text-2xl font-black text-text">{percent(metrics.officialAbstainInclusiveEmergencyRecall)}</p>
          <p className="mt-1 text-xs text-text-muted">Counts ABSTAIN as captured, per evaluator</p>
        </div>
        <div className="rounded-md border border-border bg-surface-muted p-3">
          <p className="text-xs text-text-muted">Validation scope</p>
          <p className="mt-1 text-lg font-bold text-text">{metrics.trueEmergencies} / {metrics.validationVisits}</p>
          <p className="mt-1 text-xs text-text-muted">True emergencies / all visits · ABSTAIN rate {percent(metrics.abstainRate)}</p>
          <p className="mt-1 text-xs font-semibold text-amber-800 dark:text-amber-200">Only {metrics.unassessableCases} cases ({percent(metrics.unassessableShare)}) were truly unassessable.</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-text-muted">{metrics.abstainInclusiveDefinition} These are synthetic, time-forward software-validation results, not clinical validation or hidden-test performance.</p>
    </section>
  );
}
