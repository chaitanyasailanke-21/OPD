import React, { useMemo, useState } from 'react';
import { type RawTriageIntake } from '../../triage/intake';
import { useAdvancedTriage } from '../../triage/useAdvancedTriage';

interface ReplayRow {
  visit_id: string; arrival_ts?: string; age_years: string; age_months: string; sex: string; pregnant: string; arrival_mode?: string;
  chief_complaint: string; known_conditions: string; current_medications: string;
  vitals: { sbp: string; dbp: string; hr: string; tempC: string; spo2: string };
  python: { triage_level: string; department: string; red_flags: string[] | string; confidence: number };
}

export function parseRedFlags(value: string[] | string): string[] {
  // The official flat-file convention separates RF codes with semicolons.
  return (Array.isArray(value) ? value : value.split(';'))
    .map(flag => flag.trim()).filter(Boolean);
}

const ReplayModelResult: React.FC<{ row: ReplayRow }> = ({ row }) => {
  const intake = useMemo<RawTriageIntake>(() => ({
    visitId: row.visit_id,
    arrivalTimestamp: row.arrival_ts,
    ageYears: Number(row.age_years || 0),
    ageMonths: row.age_months ? Number(row.age_months) : null,
    sex: row.sex === 'M' ? 'Male' : row.sex === 'F' ? 'Female' : 'Other',
    pregnant: row.pregnant === 'Y',
    arrivalMode: row.arrival_mode,
    vitals: {
      heartRate: row.vitals.hr, bloodPressureSys: row.vitals.sbp,
      bloodPressureDia: row.vitals.dbp, spO2: row.vitals.spo2,
      temperatureC: row.vitals.tempC,
    },
    complaint: row.chief_complaint,
    knownConditions: row.known_conditions && row.known_conditions !== '-' ? row.known_conditions.split('|') : [],
    currentMedications: row.current_medications && row.current_medications !== '-' ? row.current_medications.split('|') : [],
  }), [row]);
  const { result, status } = useAdvancedTriage(intake);
  return <article className="rounded-lg border border-border p-3"><h3 className="font-semibold">Canonical triage result</h3><p role="status" className="mt-1 text-xs">{result.abstained ? 'ABSTAIN · Nurse review now' : status === 'ready' ? 'Canonical engine ready' : status === 'loading' ? 'Loading canonical engine…' : 'Model unavailable; Section 8-only fallback active'}</p><dl className="mt-2 space-y-1 text-sm"><div>Level: {result.abstained ? 'ABSTAIN — send to nurse' : result.level}</div><div>Department: {result.department || 'Nurse review'}</div><div>Section 8 rules: {result.rulesFired.join(', ') || 'None'}</div><div>Red flags: {result.redFlags.join(', ') || 'None confirmed'}</div></dl><p className="mt-2 text-xs text-text-muted">Decision support only. A clinician decides.</p></article>;
};

export const H1ReplayPanel: React.FC = () => {
  const [rows, setRows] = useState<ReplayRow[] | null>(null);
  const [visitId, setVisitId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<ReplayRow | null>(null);

  async function loadRows() {
    if (rows) return rows;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/h1-replay.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json() as ReplayRow[];
      setRows(data);
      return data;
    } catch {
      setError('Replay data is unavailable.');
      return null;
    } finally { setLoading(false); }
  }

  const lookup = async (event: React.FormEvent) => {
    event.preventDefault();
    const data = await loadRows();
    const found = data?.find(row => row.visit_id.toLowerCase() === visitId.trim().toLowerCase());
    setSelected(found ?? null);
    if (data && !found) setError('No test visit matches that ID.');
  };

  return <section className="rounded-lg border border-border bg-surface p-4">
    <h2 className="font-semibold text-text">Replay hackathon visit</h2>
    <p className="mt-1 text-xs text-text-muted">DEMO test data only. Compare the saved Python H1 output with the current TypeScript triage result.</p>
    <form onSubmit={lookup} className="mt-3 flex flex-wrap gap-2"><label className="sr-only" htmlFor="replay-visit-id">Test visit ID</label><input id="replay-visit-id" value={visitId} onChange={e => setVisitId(e.target.value)} placeholder="Enter visit_id" className="min-h-11 min-w-56 flex-1 rounded-lg border border-border bg-surface px-3 text-sm"/><button type="submit" disabled={!visitId.trim() || loading} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{loading ? 'Loading…' : 'Replay'}</button></form>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    {selected && <div className="mt-4 grid gap-3 md:grid-cols-2"><article className="rounded-lg border border-border p-3"><h3 className="font-semibold">Saved Python H1 output</h3><dl className="mt-2 space-y-1 text-sm"><div>Level: {selected.python.triage_level}</div><div>Department: {selected.python.department}</div><div>Confidence: {selected.python.confidence.toFixed(3)}</div><div>Red flags: {parseRedFlags(selected.python.red_flags).join(', ') || 'None'}</div></dl></article><ReplayModelResult row={selected} /></div>}
  </section>;
};
