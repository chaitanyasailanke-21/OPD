import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { cleanVitals, evaluateSection8, type VitalsInput } from '../../triage/section8';

type Level = 1 | 2 | 3;
interface RuleCase { id: string; expectedRuleId?: string; threshold: string; ageBand: string; level: Level; input: VitalsInput; age: number; pregnant?: boolean; respiratoryDistress?: boolean }

export const SECTION8_SAMPLE_CASES: RuleCase[] = [
  { id: 'SPO2_CRITICAL_85', threshold: 'SpO₂ < 85%', ageBand: 'All ages', level: 1, input: { spo2: 84 }, age: 30 },
  { id: 'SPO2_CRITICAL_90_RESP', threshold: 'SpO₂ < 90% with respiratory distress', ageBand: 'All ages', level: 1, input: { spo2: 89 }, age: 30, respiratoryDistress: true },
  { id: 'SBP_SHOCK_80', threshold: 'Systolic BP < 80 mmHg', ageBand: '10 years and older', level: 1, input: { sbp: 79 }, age: 30 },
  // Primer Section 7 accepts SBP 20–260; 40 must reach the Section 8 shock floor.
  { id: 'SBP_SHOCK_40', expectedRuleId: 'SBP_SHOCK_80', threshold: 'Systolic BP 40 mmHg', ageBand: '10 years and older', level: 1, input: { sbp: 40 }, age: 30 },
  { id: 'SBP_PALS_NEONATE', threshold: 'Systolic BP < 60 mmHg', ageBand: 'Under 1 month', level: 1, input: { sbp: 59 }, age: 0.02 },
  { id: 'SBP_PALS_INFANT', threshold: 'Systolic BP < 70 mmHg', ageBand: '1 to 11 months', level: 1, input: { sbp: 69 }, age: 0.5 },
  { id: 'SBP_PALS_CHILD', threshold: 'Systolic BP < (70 + 2 × age) mmHg', ageBand: '1 to under 10 years', level: 1, input: { sbp: 71 }, age: 1 },
  { id: 'HR_BRADY_CHILD', threshold: 'Heart rate < 60 bpm', ageBand: 'Under 8 years', level: 1, input: { hr: 59 }, age: 4 },
  { id: 'SPO2_DANGER_92', threshold: 'SpO₂ < 92%', ageBand: 'All ages', level: 2, input: { spo2: 91 }, age: 30 },
  { id: 'TEMP_HYPO_35', threshold: 'Temperature ≤ 35 °C', ageBand: 'All ages', level: 2, input: { tempC: 35 }, age: 30 },
  { id: 'TEMP_INFANT_FEVER', threshold: 'Temperature ≥ 38 °C', ageBand: 'Under 3 months', level: 2, input: { tempC: 38 }, age: 0.1 },
  { id: 'TEMP_INFANT_COLD', threshold: 'Temperature < 36 °C', ageBand: 'Under 3 months', level: 2, input: { tempC: 35.9 }, age: 0.1 },
  { id: 'HR_DANGER_INFANT', threshold: 'Heart rate > 180 bpm', ageBand: 'Under 3 months', level: 2, input: { hr: 181 }, age: 0.1 },
  { id: 'HR_DANGER_TODDLER', threshold: 'Heart rate > 160 bpm', ageBand: '3 months to under 3 years', level: 2, input: { hr: 161 }, age: 1 },
  { id: 'HR_DANGER_CHILD', threshold: 'Heart rate > 140 bpm', ageBand: '3 to under 8 years', level: 2, input: { hr: 141 }, age: 5 },
  { id: 'HR_DANGER_SCHOOLAGE', threshold: 'Heart rate > 120 or ≤ 40 bpm', ageBand: '8 to under 16 years', level: 2, input: { hr: 121 }, age: 12 },
  { id: 'HR_DANGER_ADULT', threshold: 'Heart rate ≥ 131 or ≤ 40 bpm', ageBand: '16 years and older', level: 2, input: { hr: 131 }, age: 30 },
  { id: 'SBP_DANGER_LOW', threshold: 'Systolic BP ≤ 90 mmHg', ageBand: '10 years and older', level: 2, input: { sbp: 90 }, age: 30 },
  { id: 'SBP_DANGER_HIGH', threshold: 'Systolic BP ≥ 220 mmHg', ageBand: '16 years and older', level: 2, input: { sbp: 220 }, age: 30 },
  { id: 'SBP_PREG_160', threshold: 'Systolic BP ≥ 160 mmHg', ageBand: 'Pregnancy', level: 2, input: { sbp: 160 }, age: 30, pregnant: true },
  { id: 'DBP_PREG_110', threshold: 'Diastolic BP ≥ 110 mmHg', ageBand: 'Pregnancy', level: 2, input: { dbp: 110 }, age: 30, pregnant: true },
  { id: 'SPO2_AMBER_9293', threshold: 'SpO₂ 92–93%', ageBand: 'All ages', level: 3, input: { spo2: 93 }, age: 30 },
  { id: 'TEMP_AMBER_391', threshold: 'Temperature ≥ 39.1 °C', ageBand: '3 months and older', level: 3, input: { tempC: 39.1 }, age: 30 },
  { id: 'HR_AMBER_ADULT', threshold: 'Heart rate 111–130 bpm', ageBand: '16 years and older', level: 3, input: { hr: 111 }, age: 30 },
  { id: 'SBP_PREG_AMBER', threshold: 'Systolic BP 140–159 mmHg', ageBand: 'Pregnancy', level: 3, input: { sbp: 140 }, age: 30, pregnant: true },
  { id: 'DBP_PREG_AMBER', threshold: 'Diastolic BP 90–109 mmHg', ageBand: 'Pregnancy', level: 3, input: { dbp: 90 }, age: 30, pregnant: true },
];

export function runSection8SampleCase(test: RuleCase) {
  const result = evaluateSection8(cleanVitals(test.input), test.age, test.pregnant, test.respiratoryDistress);
  return result.levelFloor === test.level && result.ruleIds.includes(test.expectedRuleId ?? test.id);
}

export const Section8RulesPage: React.FC = () => {
  const [results, setResults] = useState<Record<string, boolean>>({});
  const allPassed = useMemo(() => SECTION8_SAMPLE_CASES.every(test => results[test.id] === true), [results]);
  const runAll = () => setResults(Object.fromEntries(SECTION8_SAMPLE_CASES.map(test => [test.id, runSection8SampleCase(test)])));
  return <main className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-surface p-5">
      <div><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary"/><h1 className="text-xl font-semibold text-text">Section 8 vital escalation rules</h1></div>
        <p className="mt-2 max-w-3xl text-sm text-text-muted">Primer-derived hard floors. Model output may raise urgency but must never lower a rule floor. Decision support only. A clinician decides.</p></div>
      <button type="button" onClick={runAll} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white"><Play size={16}/>Run self-test</button>
    </header>
    {Object.keys(results).length > 0 && <p role="status" className="flex items-center gap-2 text-sm">{allPassed ? <CheckCircle2 className="text-green-700"/> : <XCircle className="text-red-700"/>}{allPassed ? `All ${SECTION8_SAMPLE_CASES.length} Section 8 sample checks passed.` : 'One or more Section 8 sample checks failed.'}</p>}
    <div className="overflow-x-auto rounded-lg border border-border bg-surface"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-surface-muted text-text"><tr><th className="p-3">Rule</th><th className="p-3">Threshold</th><th className="p-3">Age band</th><th className="p-3">Floor</th><th className="p-3">Self-test</th></tr></thead><tbody>{SECTION8_SAMPLE_CASES.map(test => <tr key={test.id} className="border-t border-border"><td className="p-3 font-mono text-xs">{test.id}</td><td className="p-3">{test.threshold}</td><td className="p-3">{test.ageBand}</td><td className="p-3 font-semibold">Level {test.level}</td><td className="p-3">{results[test.id] === undefined ? 'Not run' : results[test.id] ? <span className="text-green-700">PASS</span> : <span className="text-red-700">FAIL</span>}</td></tr>)}</tbody></table></div>
    <section className="rounded-lg border border-border bg-surface p-5"><h2 className="font-semibold text-text">Expected-cost table</h2><p className="mb-3 mt-1 text-sm text-text-muted">The validated decision policy evaluates calibrated probabilities against these costs.</p><div className="grid gap-2 text-sm sm:grid-cols-2"><p>Missed emergency: <strong>20</strong></p><p>Under-triage: <strong>2 per level</strong></p><p>Over-triage: <strong>1 per level, up to 4</strong></p><p>ABSTAIN: <strong>0 if unassessable or emergency; otherwise 1.5</strong></p></div><p className="mt-4 text-sm text-text-muted">ABSTAIN when the complaint is uninformative and at most one vital is usable; route the person to a nurse now. Any Section 8 floor remains in force.</p></section>
  </main>;
};
