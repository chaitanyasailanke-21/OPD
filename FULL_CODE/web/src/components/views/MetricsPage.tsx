import { AlertTriangle } from 'lucide-react';

// Transcribed from the published M1 table at reports/RESULTS_TABLE.md.
// This keeps the judge-facing page aligned with the exact reported run.
const result = {
  recallInclusive: '84.65%',
  recallStrict: '31.16%',
  level12Count: 617,
  level12Share: '11.15%',
  abstainCount: 1055,
  abstainShare: '19.07%',
  combinedCount: 1672,
  combinedShare: '30.22%',
  unassessableCount: 99,
  explicitPrecision: '10.86%',
  primary: '0.5502',
  primaryBaseline: '0.4569',
  safety: '0.4196',
  safetyBaseline: '0.4162',
  department: '68.06%',
  departmentBaseline: '64.39%',
  redFlagF1: '0.6105',
  redFlagF1Baseline: '0.3487',
  missedEmergencyCost: '660.0',
  underTriageCost: '534.0',
  overTriageCost: '2,176.0',
  abstainCost: '1,378.5',
};

export const MetricsPage: React.FC = () => (
  <main className="space-y-6 p-4 md:p-6">
    <header>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">H1 validation metrics</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
        Untouched validation window: 2026-08-23 to 2026-08-29 (5,533 visits).
      </p>
    </header>

    <section aria-label="Emergency recall definitions" className="rounded-lg border border-green-800 bg-green-900 p-5 text-white">
      <h2 className="text-lg font-semibold">Emergency recall</h2>
      <p className="mt-2 text-base">
        Emergency recall is 84.65% counting nurse referrals (ABSTAIN) and 31.16% counting only explicit Level 1 or 2 calls.
      </p>
      <p className="mt-2 text-sm text-green-100">
        Strict recall counts true emergencies predicted Level 1 or 2. Inclusive recall also counts true emergencies sent to a nurse using ABSTAIN.
      </p>
    </section>

    <section aria-label="Expected workload" className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-lg font-medium">Expected workload</h2>
      <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
        Level 1 or 2: 11.15% (617 visits; about 89 per 800-patient day). ABSTAIN: 19.07% (1,055; about 153 per 800). Together: 30.22% (1,672; about 242 per 800).
      </p>
    </section>

    <section aria-label="Primary validation results" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Primary score" value={result.primary} detail={`baseline ${result.primaryBaseline}`} emphasis />
      <Metric title="Safety score" value={result.safety} detail={`baseline ${result.safetyBaseline}`} />
      <Metric title="Department accuracy" value={result.department} detail={`baseline ${result.departmentBaseline}`} />
      <Metric title="Red-flag micro-F1" value={result.redFlagF1} detail={`baseline ${result.redFlagF1Baseline}`} />
      <Metric title="Explicit Level 1–2 calls" value={String(result.level12Count)} detail={`${result.level12Share} of validation visits`} />
      <Metric title="ABSTAIN calls" value={result.abstainCount.toLocaleString()} detail={`${result.abstainShare} of validation visits`} />
      <Metric title="Truly unassessable" value={String(result.unassessableCount)} />
      <Metric title="Explicit Level 1–2 precision" value={result.explicitPrecision} />
    </section>

    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-lg font-medium">Validation cost breakdown</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <CostItem label="Missed emergencies" value={result.missedEmergencyCost} />
          <CostItem label="Under-triage" value={result.underTriageCost} />
          <CostItem label="Over-triage" value={result.overTriageCost} />
          <CostItem label="ABSTAIN" value={result.abstainCost} />
        </dl>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-lg font-medium">How to read these results</h2>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">
          ABSTAIN-inclusive recall includes nurse referrals; it is not the share of emergencies assigned an explicit Level 1 or 2. The explicit Level 1–2 precision is 10.86%, so most such calls in this validation set were not true emergencies.
        </p>
      </div>
    </section>

    <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} />Limits</h2>
      <p className="mt-2">These synthetic holdout metrics are descriptive evidence, not clinical validation. ABSTAIN refers to nurse review. A clinician decides.</p>
    </section>
    <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Decision support only. A clinician decides.</p>
  </main>
);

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
