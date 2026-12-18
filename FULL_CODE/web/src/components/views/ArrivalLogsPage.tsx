import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface ArrivalVisit {
  id: string;
  display_name: string | null;
  created_at: string;
  stage: string;
  stage_changed_at: string;
  reasons: unknown;
}
interface ExitLog {
  id: number; visit_code: string; patient_name: string; patient_age: number | null;
  patient_sex: string | null; chief_complaint: string | null; red_flags: string[];
  triage_level: string | null; department: string | null; arrival_at: string; exit_at: string;
  disposition: string; destination_hospital: string | null;
}

function metadata(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

const time = (value: string | null | undefined) => value ? new Date(value).toLocaleString() : '—';

export const ArrivalLogsPage: React.FC = () => {
  const [rows, setRows] = useState<ArrivalVisit[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [view, setView] = useState<'live' | 'exits'>('live');
  const [exitRows, setExitRows] = useState<ExitLog[]>([]);
  const [exitMessage, setExitMessage] = useState('');

  const load = async () => {
    if (!supabase) { setMessage('Arrival logs require an active staff connection.'); setLoading(false); return; }
    const { data, error } = await supabase.from('visits')
      .select('id,display_name,created_at,stage,stage_changed_at,reasons')
      .order('created_at', { ascending: false }).limit(500);
    if (error) { setMessage('Could not load arrival logs. Check the staff session and database policy.'); setLoading(false); return; }
    setRows((data ?? []) as ArrivalVisit[]);
    const { data: exits, error: exitError } = await supabase.from('visit_exit_logs')
      .select('id,visit_code,patient_name,patient_age,patient_sex,chief_complaint,red_flags,triage_level,department,arrival_at,exit_at,disposition,destination_hospital')
      .order('exit_at', { ascending: false }).limit(500);
    if (exitError) setExitMessage('Exit history needs the transfers and exit-log SQL migration.');
    else { setExitRows((exits ?? []) as ExitLog[]); setExitMessage(''); }
    setMessage(''); setLoading(false);
  };

  useEffect(() => {
    void load();
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel('arrival-logs-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => { void load(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visit_exit_logs' }, () => { void load(); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, []);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (view === 'exits') return exitRows.filter(row => !term || [row.visit_code, row.patient_name, row.department, row.disposition, row.destination_hospital, row.chief_complaint, ...(row.red_flags ?? [])].some(value => String(value ?? '').toLowerCase().includes(term)));
    if (!term) return rows;
    return rows.filter(row => {
      const meta = metadata(row.reasons);
      return [row.display_name, row.id, meta.visit_code, meta.token_number]
        .some(value => String(value ?? '').toLowerCase().includes(term));
    });
  }, [query, rows, view, exitRows]);

  const headers = view === 'exits'
    ? ['Serial', 'Visit ID', 'Patient', 'Sex', 'Level', 'Department', 'Complaint / red flags', 'Disposition', 'Arrival timestamp', 'Exit timestamp', 'Destination']
    : ['Serial', 'Visit ID', 'Date', 'Token', 'Arrival timestamp', 'Consultation minutes', 'Consult start timestamp'];

  return <main className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold text-text">Arrival logs</h1><p className="mt-1 text-sm text-text-muted">Live visits and recorded exits.</p></div>
      <button type="button" onClick={() => { setLoading(true); void load(); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text"><RefreshCw size={16}/> Refresh</button>
    </header>
    <div role="tablist" aria-label="Arrival log source" className="inline-flex rounded-lg border border-border bg-surface p-1">
      <button role="tab" aria-selected={view === 'live'} onClick={() => setView('live')} className={`min-h-10 rounded-md px-3 text-sm ${view === 'live' ? 'bg-primary text-white' : 'text-text-muted'}`}>Live arrivals</button>
      <button role="tab" aria-selected={view === 'exits'} onClick={() => setView('exits')} className={`min-h-10 rounded-md px-3 text-sm ${view === 'exits' ? 'bg-primary text-white' : 'text-text-muted'}`}>Exit logs</button>
    </div>
    <label className="relative block max-w-md"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"/><span className="sr-only">Search arrival logs</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search visit ID, token, or name" className="min-h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-text"/></label>
    {message && <p role="status" className="rounded-lg border border-border bg-surface p-3 text-sm text-text">{message}</p>}
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
        <thead className="bg-surface-muted text-xs uppercase tracking-wide text-text-muted"><tr>{headers.map(item => <th key={item} className="px-3 py-3 font-semibold">{item}</th>)}</tr></thead>
        <tbody>{loading ? <tr><td colSpan={headers.length} className="px-3 py-8 text-center text-text-muted">Loading logs…</td></tr> : filtered.length === 0 ? <tr><td colSpan={headers.length} className="px-3 py-8 text-center text-text-muted">{view === 'exits' ? 'No completed or departed visits have been logged.' : 'No arrival records match this search.'}</td></tr> : view === 'exits' ? (filtered as ExitLog[]).map((row,index) => <tr key={row.id} className="border-t border-border align-top"><td className="px-3 py-3 tabular-nums">{index+1}</td><td className="px-3 py-3 font-mono font-semibold">{row.visit_code}</td><td className="px-3 py-3">{row.patient_name} · {row.patient_age ?? 'Age unknown'}</td><td className="px-3 py-3">{row.patient_sex ?? '—'}</td><td className="px-3 py-3">{row.triage_level ? `Level ${row.triage_level}` : '—'}</td><td className="px-3 py-3">{row.department ?? '—'}</td><td className="max-w-xs px-3 py-3">{row.chief_complaint || 'No complaint recorded.'}{row.red_flags.length > 0 && <div className="mt-1 text-xs text-text-muted">Flags: {row.red_flags.join(', ')}</div>}</td><td className="px-3 py-3">{row.disposition}</td><td className="px-3 py-3">{time(row.arrival_at)}</td><td className="px-3 py-3">{time(row.exit_at)}</td><td className="px-3 py-3">{row.destination_hospital ?? '—'}</td></tr>) : (filtered as ArrivalVisit[]).map((row, index) => {
          const meta = metadata(row.reasons);
          const consultStart = typeof meta.consult_start_timestamp === 'string' ? meta.consult_start_timestamp : row.stage === 'with_doctor' ? row.stage_changed_at : null;
          const suppliedMinutes = typeof meta.consultation_minutes === 'number' ? meta.consultation_minutes : null;
          const runningMinutes = row.stage === 'with_doctor' && consultStart ? Math.max(0, Math.floor((Date.now() - Date.parse(consultStart)) / 60000)) : null;
          return <tr key={row.id} className="border-t border-border align-top"><td className="px-3 py-3 tabular-nums">{index + 1}</td><td className="px-3 py-3 font-mono font-semibold">{String(meta.visit_code ?? `OPD-${row.id.slice(0, 8).toUpperCase()}`)}</td><td className="px-3 py-3">{new Date(row.created_at).toLocaleDateString()}</td><td className="px-3 py-3 font-mono">{String(meta.token_number ?? '—')}</td><td className="px-3 py-3">{time(row.created_at)}</td><td className="px-3 py-3">{suppliedMinutes ?? runningMinutes ?? '—'}</td><td className="px-3 py-3">{time(typeof meta.fcfs_consult_start_ts === 'string' ? meta.fcfs_consult_start_ts : null)}</td></tr>;
        })}</tbody>
      </table>
    </div>
    {view === 'exits' && exitMessage && <p role="status" className="text-xs text-text-muted">{exitMessage}</p>}
    <p className="text-xs text-text-muted">Visits marked Completed or Left are recorded in Exit logs with triage priority and exit time. Live consultation duration appears after a visit enters the “With doctor” stage. Decision support only. A clinician decides.</p>
  </main>;
};
