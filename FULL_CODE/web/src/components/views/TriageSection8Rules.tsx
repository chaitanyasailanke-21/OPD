interface TriageSection8RulesProps {
  ruleIds: string[];
}

export function TriageSection8Rules({ ruleIds }: TriageSection8RulesProps) {
  return (
    <section aria-labelledby="section8-live-title" aria-live="polite" className="rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30" data-testid="section8-live-rules">
      <h4 id="section8-live-title" className="text-sm font-bold text-amber-950 dark:text-amber-100">Section 8 · hard-coded vital escalation on this intake</h4>
      <p className="mt-1 text-xs text-amber-950 dark:text-amber-100">Validated live vital readings are checked against the primer thresholds. A fired vital rule creates an urgency floor; the model cannot lower it.</p>
      {ruleIds.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Fired Section 8 rule IDs">
          {ruleIds.map(id => <li key={id} className="rounded border border-amber-600 bg-white px-2 py-1 font-mono text-xs font-bold text-amber-950 dark:bg-amber-950 dark:text-amber-100" data-testid="section8-rule-id">{id}</li>)}
        </ul>
      ) : (
        <p className="mt-2 text-xs font-semibold text-amber-950 dark:text-amber-100" data-testid="section8-no-rule">No Section 8 vital escalation rule fired on the sanitized values.</p>
      )}
    </section>
  );
}
