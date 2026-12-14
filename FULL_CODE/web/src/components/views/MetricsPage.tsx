import report from '../../../../h1_triage/reports/validation.json';
import { AlertTriangle } from 'lucide-react';

const percent = (value: number | null | undefined) => value == null ? '—' : `${(value * 100).toFixed(1)}%`;

export const MetricsPage: React.FC = () => {
  const score = report.score;
  const confusionRows = Object.entries(score.confusion_true_by_pred)
    .flatMap(([actual, predicted]) => Object.entries(predicted)
      .filter(([guess, count]) => guess !== actual && count > 0)
      .map(([guess, count]) => ({ actual, guess, count })))
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);
  return (
    <main className="space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">H1 validation metrics</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Untouched validation window: {report.split.validation_start} to {report.split.validation_end}.
        </p>
      </header>

      <section aria-label="Primary validation results" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric title="Emergency recall" value={percent(score.emergency_recall)} detail={`${score.n_true_emergencies - score.n_missed_emergencies} of ${score.n_true_emergencies} emergencies`} emphasis />
        <Metric title="Primary score" value={score.primary_score.toFixed(3)} detail={`baseline ${report.baseline.primary_score.toFixed(3)}`} />
        <Metric title="Safety score" value={score.normalised_safety_score.toFixed(3)} />
        <Metric title="Department accuracy" value={percent(score.department_accuracy)} detail={`baseline ${percent(report.baseline.department_accuracy)}`} />
        <Metric title="Red-flag micro-F1" value={score.red_flag_micro_f1.toFixed(3)} detail={`baseline ${report.baseline.red_flag_micro_f1.toFixed(3)}`} />
        <Metric title="Level 1–2 share" value={percent(report.rates.predicted_strict_level_1_2)} detail={`true emergency rate ${percent(report.rates.true_emergency)}`} />
        <Metric title="Missed emergencies" value={String(score.n_missed_emergencies)} />
        <Metric title="Over-triage cost" value={score.cost_breakdown.over_triage.toLocaleString()} />
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h2 className="mb-3 text-lg font-medium">Emergency recall and over-triage by group</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 dark:border-slate-700"><th className="p-2">Group</th><th className="p-2">Visits</th><th className="p-2">Emergencies</th><th className="p-2">Recall</th><th className="p-2">Over-triage</th></tr></thead>
            <tbody>{report.fairness.map(row => (
              <tr key={row.group} className="border-b border-slate-100 dark:border-slate-800">
                <td className="p-2">{row.group}</td><td className="p-2">{row.n}</td><td className="p-2">{row.n_emergencies}</td>
                <td className="p-2">{percent(row.emergency_recall)}</td><td className="p-2">{percent(row.over_triage_rate)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-medium">Validation cost breakdown</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <CostItem label="Missed emergencies" value={score.cost_breakdown.missed_emergencies} />
            <CostItem label="Under-triage" value={score.cost_breakdown.under_triage_non_emergency} />
            <CostItem label="Over-triage" value={score.cost_breakdown.over_triage} />
            <CostItem label="Abstain" value={score.cost_breakdown.abstain} />
          </dl>
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">The holdout has {score.n_missed_emergencies} missed emergencies and {score.n_abstain} abstentions. The predicted Level 1–2 share is {percent(report.rates.predicted_strict_level_1_2)} versus a {percent(report.rates.true_emergency)} true emergency rate.</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-medium">Five largest level confusions</h2>
          <ol className="mt-3 space-y-2 text-sm">
            {confusionRows.map((row, index) => <li key={`${row.actual}-${row.guess}`} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 dark:border-slate-800"><span>{index + 1}. True Level {row.actual} → predicted {row.guess === 'ABSTAIN' ? 'ABSTAIN' : `Level ${row.guess}`}</span><strong>{row.count}</strong></li>)}
          </ol>
        </div>
      </section>

      <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
        <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle size={18} />Limits and fairness notes</h2>
        <p className="mt-2">This validation set is synthetic and the result is prototype evidence, not clinical validation. {score.n_missed_emergencies} of {score.n_true_emergencies} true emergencies were missed; over-triage cost was {score.cost_breakdown.over_triage.toLocaleString()}. The Level 1–2 share ({percent(report.rates.predicted_strict_level_1_2)}) remains above the {percent(report.rates.true_emergency)} true emergency rate, and group recall gaps over 0.05 remain; see the validation report for affected age, sex and complaint-style groups. Department accuracy is fragile synthetic-data evidence. A clinician decides.</p>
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

function CostItem({ label, value }: { label: string; value: number }) {
  return <div><dt className="text-xs text-slate-600 dark:text-slate-300">{label}</dt><dd className="mt-1 text-lg font-semibold">{value.toLocaleString()}</dd></div>;
}
