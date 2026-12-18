import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { localApi } from '../lib/localApi';

interface VisitRow { id: string; display_name: string | null; age_years: number | null; age_months: number | null; sex: string | null; level: string | null; department: string | null; complaint: string; vitals: Record<string, unknown>; red_flags: string[]; reasons: unknown; rule_ids: string[]; stage: string; stage_changed_at: string; stage_changed_by_name: string | null; bed_id: string | null; visit_notes: string; created_at: string; }
interface AuditRow { id: number; at: string; actor_name: string | null; action: string; details: unknown; }

export const PatientDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const [visit, setVisit] = useState<VisitRow | null>(null);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('Loading visit…');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      if (!localApi) { setMessage('Patient records are unavailable until local database API is ready.'); return; }
      const client = localApi;
      const { data, error } = await client.from('visits').select('id,display_name,age_years,age_months,sex,level,department,complaint,vitals,red_flags,reasons,rule_ids,stage,stage_changed_at,stage_changed_by_name,bed_id,visit_notes,created_at').eq('id', id).maybeSingle();
      if (!active) return;
      if (error || !data) { setMessage('Visit not found or staff access is unavailable.'); return; }
      const row = data as VisitRow; setVisit(row); setNotes(row.visit_notes ?? ''); setMessage('');
      const [{ data: auditRows }, { error: auditError }] = await Promise.all([
        client.from('audit_log').select('id,at,actor_name,action,details').eq('target', id).order('at', { ascending: false }).limit(30),
        client.from('audit_log').insert({ action: 'patient_view', target: id, actor_name: row.stage_changed_by_name ?? 'Staff', details: null }),
      ]);
      if (active) setAudit((auditRows ?? []) as AuditRow[]);
      void auditError;
    })();
    return () => { active = false; };
  }, [id]);
  const saveNotes = async () => {
    if (!localApi || !visit) return;
    setSaving(true);
    const client = localApi;
    const { error } = await client.from('visits').update({ visit_notes: notes.slice(0, 4000) }).eq('id', visit.id);
    if (error) setMessage('Could not save notes.'); else { setMessage('Notes saved.'); setVisit({ ...visit, visit_notes: notes.slice(0, 4000) }); }
    setSaving(false);
  };
  if (!visit) return <main className="rounded-lg border border-border bg-surface p-5"><h1 className="text-xl font-semibold">Patient record</h1><p role="status" className="mt-2 text-sm text-text-muted">{message}</p></main>;
  const vitals = Object.entries(visit.vitals ?? {}).filter(([, value]) => value != null);
  const reasonFields = visit.reasons && typeof visit.reasons === 'object' && !Array.isArray(visit.reasons) ? visit.reasons as Record<string, unknown> : {};
  const visitCode = typeof reasonFields.visit_code === 'string' ? reasonFields.visit_code : `OPD-${visit.id.slice(0, 8).toUpperCase()}`;
  const tokenNumber = typeof reasonFields.token_number === 'string' ? reasonFields.token_number : `T-${visitCode.slice(-4)}`;
  const checks = [
    ['Patient name', Boolean(visit.display_name?.trim())], ['Age', visit.age_years !== null],
    ['Sex', Boolean(visit.sex)], ['Chief complaint', Boolean(visit.complaint?.trim())],
    ['Triage level', Boolean(visit.level)], ['Department', Boolean(visit.department)],
  ];
  return <main className="space-y-4"><header className="rounded-lg border border-border bg-surface p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">{visit.display_name || 'Name not recorded'}</h1><p className="mt-1 font-mono text-sm text-text-muted">{visitCode} · Token {tokenNumber}</p><p className="mt-1 text-sm text-text-muted">Age {visit.age_years ?? '—'} · {visit.sex ?? '—'} · {visit.stage}</p></div><div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-center"><p className="text-xs text-text-muted">Triage priority</p><p className="text-xl font-bold text-primary">{visit.level ? `Level ${visit.level}` : 'Pending'}</p></div></div><p className="mt-3 text-xs text-text-muted">Decision support only. A clinician decides.</p></header><section className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Intake checklist</h2><p className="mt-1 text-xs text-text-muted">This checks that intake fields were recorded; it does not report diagnostic tests.</p><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-text-muted"><th className="py-2">Item</th><th className="py-2">Result</th></tr></thead><tbody>{checks.map(([label, passed]) => <tr key={label as string} className="border-b border-border/70"><td className="py-2">{label}</td><td className={`py-2 font-semibold ${passed ? 'text-primary' : 'text-amber-700'}`}>{passed ? '✓ Passed — recorded' : '✗ Failed — missing'}</td></tr>)}</tbody></table></div></section><div className="grid gap-4 lg:grid-cols-2"><section className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Triage</h2><p className="mt-2 text-sm">{visit.department ?? 'Department pending'} · {visit.stage}</p><p className="mt-2 text-sm">{visit.complaint || 'No complaint recorded.'}</p><p className="mt-2 text-xs text-text-muted">Rules: {visit.rule_ids?.join(', ') || 'None recorded'}</p><p className="mt-2 text-xs text-text-muted">Red flags: {visit.red_flags?.join(', ') || 'None recorded'}</p><h3 className="mt-4 text-sm font-semibold">Reasons</h3><pre className="mt-1 whitespace-pre-wrap text-xs">{JSON.stringify(visit.reasons, null, 2)}</pre></section><section className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Vitals</h2><dl className="mt-2 grid grid-cols-2 gap-2 text-sm">{vitals.length ? vitals.map(([key, value]) => <div key={key}><dt className="text-xs text-text-muted">{key}</dt><dd>{String(value)}</dd></div>) : <p className="text-sm text-text-muted">No vitals recorded.</p>}</dl><p className="mt-4 text-sm">Bed: {visit.bed_id ?? 'Not assigned'}</p><p className="mt-1 text-xs text-text-muted">Arrived {new Date(visit.created_at).toLocaleString()} · Stage updated {new Date(visit.stage_changed_at).toLocaleString()} by {visit.stage_changed_by_name ?? 'Staff'}</p></section></div><section className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Care notes</h2><textarea value={notes} maxLength={4000} onChange={e => setNotes(e.target.value)} rows={4} className="mt-2 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"/><button type="button" disabled={saving} onClick={() => void saveNotes()} className="mt-2 min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save notes'}</button></section><section className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Audit trail</h2>{audit.length === 0 ? <p className="mt-2 text-sm text-text-muted">No visit audit events yet.</p> : <ol className="mt-2 space-y-2">{audit.map(row => <li key={row.id} className="border-t border-border pt-2 text-sm"><strong>{row.action}</strong> · {row.actor_name ?? 'Staff'} · {new Date(row.at).toLocaleString()}</li>)}</ol>}</section><p role="status" className="text-sm text-text-muted">{message}</p></main>;
};
