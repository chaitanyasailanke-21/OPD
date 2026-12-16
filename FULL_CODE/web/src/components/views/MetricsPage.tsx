import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Score {
  primary_score: number;
  normalised_safety_score: number;
  emergency_recall: number;
  department_accuracy: number;
  red_flag_micro_f1: number;
  n_scored: number;
  n_level_1_2_calls: number;
  n_abstain_calls: number;
  n_unassessable: number;
  strict_emergency_recall: number;
  abstain_inclusive_emergency_recall: number;
  explicit_level_1_2_precision: number;
  cost_breakdown: {
    missed_emergencies: number;
    under_triage_non_emergency: number;
    over_triage: number;
    abstain: number;
  };
}

interface ValidationDocument { mine?: Score; }

const percent = (value: number) => Number.isFinite(value) ? `${(value * 100).toFixed(2)}%` : 'Unavailable';
const count = (value: number) => Number.isFinite(value) ? value.toLocaleString() : 'Unavailable';
const decimal = (value: number) => Number.isFinite(value) ? value.toFixed(4) : 'Unavailable';
const money = (value: number) => Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 1 }) : 'Unavailable';
const perDay = (n: number, total: number) => total > 0 ? Math.round((n / total) * 800) : 0;

export const MetricsPage: React.FC = () => {
  const [score, setScore] = useState<Score | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/validation.json')
      .then(response => {
        if (!response.ok) throw new Error('Validation metrics unavailable');
        return response.json() as Promise<ValidationDocument>;
      })
      .then(document => {
        if (!document.mine || !active) throw new Error('Validation metrics unavailable');
        setScore(document.mine);
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []);

  if (!score) return <main className="space-y-4 p-4 md:p-6">
    <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">H1 validation metrics</h1>
    <p role={error ? 'alert' : 'status'} className="text-sm text-slate-600 dark:text-slate-300">
      {error ? 'Validation metrics could not be loaded.' : 'Loading saved validation metrics…'}
    </p>
  </main>;

  const flagged = score.n_level_1_2_calls;
  const abstained = score.n_abstain_calls;
  const combined = flagged + abstained;
  return (
    <main className="space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">H1 validation metrics</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Untouched validation window: 2026-08-23 to 2026-08-29 ({count(score.n_scored)} visits).</p>
      </header>

      <section aria-label="Emergency recall definitions" className="rounded-lg border border-green-800 bg-green-900 p-5 text-white">
        <h2 className="text-lg font-semibold">Emergency recall</h2>
        <p className="mt-2 text-base">Emergency recall is {percent(score.abstain_inclusive_emergency_recall)} counting nurse referrals (ABSTAIN) and {percent(score.strict_emergency_recall)} counting only explicit Level 1 or 2 calls.</p>
        <p className="mt-2 text-sm text-green-100">Strict recall counts true emergencies predicted Level 1 or 2. Inclusive recall also counts true emergencies sent to a nurse using ABSTAIN.</p>
      </section>

      <section aria-label="Expected workload" className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-lg font-medium">Expected workload</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
          Level 1 or 2: {percent(flagged / Math.max(1, score.n_scored))} ({count(flagged)} visits; about {perDay(flagged, score.n_scored)} per 800-patient day). ABSTAIN: {percent(abstained / Math.max(1, score.n_scored))} ({count(abstained)}; about {perDay(abstained, score.n_scored)} per 800). Together: {percent(combined / Math.max(1, score.n_scored))} ({count(combined)}; about {perDay(combined, score.n_scored)} per 800).
        </p>
      </section>

      <section aria-label="Primary validation results" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Primary score" value={decimal(score.primary_score)} emphasis />
        <Metric title="Safety score" value={decimal(score.normalised_safety_score)} />
        <Metric title="Department accuracy" value={percent(score.department_accuracy)} />
        <Metric title="Red-flag micro-F1" value={percent(score.red_flag_micro_f1)} />
        <Metric title="Explicit Level 1–2 calls" value={count(flagged)} detail={`${percent(flagged / Math.max(1, score.n_scored))} of validation visits`} />
        <Metric title="ABSTAIN calls" value={count(abstained)} detail={`${percent(abstained / Math.max(1, score.n_scored))} of validation visits`} />
        <Metric title="Truly unassessable" value={count(score.n_unassessable)} />
        <Metric title="Explicit Level 1–2 precision" value={percent(score.explicit_level_1_2_precision)} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-medium">Validation cost breakdown</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <CostItem label="Missed emergencies" value={money(score.cost_breakdown.missed_emergencies)} />
            <CostItem label="Under-triage" value={money(score.cost_breakdown.under_triage_non_emergency)} />
            <CostItem label="Over-triage" value={money(score.cost_breakdown.over_triage)} />
            <CostItem label="ABSTAIN" value={money(score.cost_breakdown.abstain)} />
          </dl>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-medium">How to read these results</h2>
          <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">ABSTAIN-inclusive recall includes nurse referrals; it is not the share of emergencies assigned an explicit Level 1 or 2. Explicit Level 1–2 precision is {percent(score.explicit_level_1_2_precision)}.</p>
        </div>
      </section>

      <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
        <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} />Limits</h2>
        <p className="mt-2">These results use synthetic data and a simplified implementation of the hackathon primer, not a clinically validated protocol. ABSTAIN was {percent(abstained / Math.max(1, score.n_scored))} of validation visits. Over-triage cost was {money(score.cost_breakdown.over_triage)}. Small subgroups make fairness estimates uncertain. This prototype is not for clinical use; a clinician decides.</p>
      </section>
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Decision support only. A clinician decides.</p>
    </main>
  );
};

function Metric({ title, value, detail, emphasis = false }: { title: string; value: string; detail?: string; emphasis?: boolean }) {
  return <article className={`rounded-lg border p-4 ${emphasis ? 'border-green-800 bg-green-900 text-white' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}>
    <h2 className={`text-sm ${emphasis ? 'text-green-100' : 'text-slate-600 dark:text-slate-300'}`}>{title}</h2>
    <p className="mt-2 text-3xl font-semibold">{value}</p>
    {detail && <p className={`mt-1 text-xs ${emphasis ? 'text-green-100' : 'text-slate-500 dark:text-slate-400'}`}>{detail}</p>}
  </article>;
}

function CostItem({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-slate-600 dark:text-slate-300">{label}</dt><dd className="mt-1 text-lg font-semibold">{value}</dd></div>;
}
