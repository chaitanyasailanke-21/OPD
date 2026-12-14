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
interface DemoLog {
  visit_id: string;
  opd_date: string;
  token_no: string;
  arrival_ts: string;
  consult_minutes: number | null;
  fcfs_consult_start_ts: string;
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
  const [view, setView] = useState<'live' | 'demo'>('live');
  const [demoRows, setDemoRows] = useState<DemoLog[]>([]);
  const [demoLoading, setDemoLoading] = useState(false);

  const load = async () => {
    if (!supabase) { setMessage('Arrival logs require an active staff connection.'); setLoading(false); return; }
    const { data, error } = await supabase.from('visits')
      .select('id,display_name,created_at,stage,stage_changed_at,reasons')
      .order('created_at', { ascending: false }).limit(500);
    if (error) { setMessage('Could not load arrival logs. Check the staff session and database policy.'); setLoading(false); return; }
    setRows((data ?? []) as ArrivalVisit[]);
    setMessage(''); setLoading(false);
  };

  useEffect(() => {
    void load();
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel('arrival-logs-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => { void load(); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (view !== 'demo' || demoRows.length) return;
    let alive = true;
    setDemoLoading(true);
    void fetch('/demo-arrival-logs.json')
      .then(response => { if (!response.ok) throw new Error('Unavailable'); return response.json(); })
      .then(payload => { if (alive) setDemoRows((payload.records ?? []) as DemoLog[]); })
      .catch(() => { if (alive) setMessage('The DEMO arrival-log sample could not be loaded.'); })
      .finally(() => { if (alive) setDemoLoading(false); });
    return () => { alive = false; };
  }, [view, demoRows.length]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (view === 'demo') {
      return demoRows.filter(row => !term || [row.visit_id, row.token_no, row.opd_date].some(value => value.toLowerCase().includes(term)));
    }
    if (!term) return rows;
    return rows.filter(row => {
      const meta = metadata(row.reasons);
      return [row.display_name, row.id, meta.visit_code, meta.token_number]
        .some(value => String(value ?? '').toLowerCase().includes(term));
    });
  }, [query, rows, view, demoRows]);

  return <main className="space-y-4">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold text-text">Arrival logs</h1><p className="mt-1 text-sm text-text-muted">Live visits and the historical DEMO arrival log.</p></div>
      {view === 'live' && <button type="button" onClick={() => { setLoading(true); void load(); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-text"><RefreshCw size={16}/> Refresh</button>}
    </header>
    <div role="tablist" aria-label="Arrival log source" className="inline-flex rounded-lg border border-border bg-surface p-1">
      <button role="tab" aria-selected={view === 'live'} onClick={() => setView('live')} className={`min-h-10 rounded-md px-3 text-sm ${view === 'live' ? 'bg-primary text-white' : 'text-text-muted'}`}>Live arrivals</button>
      <button role="tab" aria-selected={view === 'demo'} onClick={() => setView('demo')} className={`min-h-10 rounded-md px-3 text-sm ${view === 'demo' ? 'bg-primary text-white' : 'text-text-muted'}`}>Historical DEMO log</button>
    </div>
    <label className="relative block max-w-md"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"/><span className="sr-only">Search arrival logs</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search visit ID, token, or name" className="min-h-11 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm text-text"/></label>
    {message && <p role="status" className="rounded-lg border border-border bg-surface p-3 text-sm text-text">{message}</p>}
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
        <thead className="bg-surface-muted text-xs uppercase tracking-wide text-text-muted"><tr>{['Serial', 'Visit ID', 'Date', 'Token', 'Arrival timestamp', 'Consultation minutes', 'Consult start timestamp'].map(item => <th key={item} className="px-3 py-3 font-semibold">{item}</th>)}</tr></thead>
        <tbody>{(view === 'live' ? loading : demoLoading) ? <tr><td colSpan={7} className="px-3 py-8 text-center text-text-muted">Loading arrival logs…</td></tr> : filtered.length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-text-muted">No arrival records match this search.</td></tr> : view === 'demo' ? (filtered as DemoLog[]).map((row, index) => <tr key={`${row.visit_id}-${index}`} className="border-t border-border align-top"><td className="px-3 py-3 tabular-nums">{index + 1}</td><td className="px-3 py-3 font-mono font-semibold">{row.visit_id}</td><td className="px-3 py-3">{row.opd_date}</td><td className="px-3 py-3 font-mono">{row.token_no}</td><td className="px-3 py-3">{time(row.arrival_ts)}</td><td className="px-3 py-3">{row.consult_minutes ?? '—'}</td><td className="px-3 py-3">{time(row.fcfs_consult_start_ts)}</td></tr>) : (filtered as ArrivalVisit[]).map((row, index) => {
          const meta = metadata(row.reasons);
          const consultStart = typeof meta.consult_start_timestamp === 'string' ? meta.consult_start_timestamp : row.stage === 'with_doctor' ? row.stage_changed_at : null;
          const suppliedMinutes = typeof meta.consultation_minutes === 'number' ? meta.consultation_minutes : null;
          const runningMinutes = row.stage === 'with_doctor' && consultStart ? Math.max(0, Math.floor((Date.now() - Date.parse(consultStart)) / 60000)) : null;
          return <tr key={row.id} className="border-t border-border align-top"><td className="px-3 py-3 tabular-nums">{index + 1}</td><td className="px-3 py-3 font-mono font-semibold">{String(meta.visit_code ?? `OPD-${row.id.slice(0, 8).toUpperCase()}`)}</td><td className="px-3 py-3">{new Date(row.created_at).toLocaleDateString()}</td><td className="px-3 py-3 font-mono">{String(meta.token_number ?? '—')}</td><td className="px-3 py-3">{time(row.created_at)}</td><td className="px-3 py-3">{suppliedMinutes ?? runningMinutes ?? '—'}</td><td className="px-3 py-3">{time(typeof meta.fcfs_consult_start_ts === 'string' ? meta.fcfs_consult_start_ts : null)}</td></tr>;
        })}</tbody>
      </table>
    </div>
    <p className="text-xs text-text-muted">The historical DEMO log comes from synthetic arrival data. Live consultation duration appears after a visit enters the “With doctor” stage. Decision support only. A clinician decides.</p>
  </main>;
};
