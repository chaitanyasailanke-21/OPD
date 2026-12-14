import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface ArrivalRow {
  id: string; case_code: string; created_at: string; name: string; age: number | null;
  sex: string | null; travel_mode: string | null; emergency_types: string[]; description: string | null;
  self_sbp: number | null; self_dbp: number | null; self_hr: number | null; provisional_level: string | null;
}

export const ArrivingPanel: React.FC = () => {
  const [rows, setRows] = useState<ArrivalRow[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const reload = useCallback(async () => {
    if (!supabase) { setMessage('Arrival updates are unavailable until Supabase is configured.'); return; }
    const { data, error } = await supabase.from('pre_arrival').select('id,case_code,created_at,name,age,sex,travel_mode,emergency_types,description,self_sbp,self_dbp,self_hr,provisional_level').eq('arrived', false).order('created_at', { ascending: true });
    if (error) { setMessage('Could not load pre-arrival cases.'); return; }
    setRows((data ?? []) as ArrivalRow[]);
    setMessage('');
  }, []);
  useEffect(() => {
    void reload();
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel('pre-arrival-live').on('postgres_changes', { event: '*', schema: 'public', table: 'pre_arrival' }, () => { void reload(); }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [reload]);

  const markArrived = async (row: ArrivalRow) => {
    if (!supabase) return;
    setBusy(row.id);
    const { data, error } = await supabase.rpc('arrive_prearrival', { p_case: row.id });
    setBusy(null);
    if (error) { setMessage('Could not convert this case to a visit. Re-measure and create a triage record manually.'); return; }
    setMessage(`Case ${row.case_code} registered as a visit. Re-measure vitals before triage.`);
    setRows(current => current.filter(item => item.id !== row.id));
    void data;
  };

  return <section className="rounded-lg border border-border bg-surface p-4"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-text">Arriving</h2><span className="rounded-full bg-surface-muted px-2 py-1 text-xs">{rows.length}</span></div><p className="mt-1 text-xs text-text-muted">Self-reported, unverified information. Re-measure vitals on arrival.</p>{message && <p role="status" className="mt-2 text-sm text-text-muted">{message}</p>}{rows.length === 0 ? <p className="mt-3 text-sm text-text-muted">No active pre-arrival cases.</p> : <ul className="mt-3 space-y-2">{rows.map(row => <li key={row.id} className="rounded-lg border border-border p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{row.name} · {row.age ?? 'Age unknown'}</p><p className="text-xs text-text-muted">Case {row.case_code} · {row.travel_mode || 'Travel mode unknown'}</p></div><button type="button" disabled={busy === row.id} onClick={() => void markArrived(row)} className="min-h-10 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50">{busy === row.id ? 'Registering…' : 'Patient arrived'}</button></div><p className="mt-2 text-sm">{row.emergency_types.join(', ')}{row.description ? ` — ${row.description}` : ''}</p><p className="mt-1 text-xs text-amber-700">Self-reported, unverified · BP {row.self_sbp ?? '—'}/{row.self_dbp ?? '—'} · HR {row.self_hr ?? '—'}</p></li>)}</ul>}</section>;
};
