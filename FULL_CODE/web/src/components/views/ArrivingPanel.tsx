import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

interface ArrivalRow {
  id: string; case_code: string; created_at: string; name: string; age: number | null;
  sex: string | null; travel_mode: string | null; emergency_types: string[]; description: string | null;
  self_sbp: number | null; self_dbp: number | null; self_hr: number | null; provisional_level: string | null;
}

export const ArrivingPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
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

  return <section className={`rounded-lg border border-border bg-surface ${compact ? 'p-3' : 'p-4'}`}>
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-text">Arriving</h2><span className="rounded-full bg-surface-muted px-2 py-1 text-xs">{rows.length}</span></div>
    <p className="mt-1 text-xs text-text-muted">Self-reported and unverified · re-measure on arrival.</p>
    {message && <p role="status" className="mt-2 text-xs text-text-muted">{message}</p>}
    {rows.length === 0 ? <p className="mt-3 text-sm text-text-muted">No one is arriving right now.</p> : <ul className={`mt-2 space-y-2 overflow-y-auto ${compact ? 'max-h-44' : 'max-h-[28rem]'}`}>
      {rows.map(row => <li key={row.id} className={`rounded-lg border border-border ${compact ? 'p-2' : 'p-3'}`}>
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.name} · {row.age ?? 'Age unknown'}</p><p className="text-xs text-text-muted">{row.emergency_types.join(', ') || row.description || 'Details not provided'}</p><p className="text-xs text-text-muted">{row.travel_mode || 'Travel mode unknown'} · Case {row.case_code}</p></div>
        <button type="button" disabled={busy === row.id} onClick={() => void markArrived(row)} className="min-h-10 shrink-0 rounded-lg bg-primary px-2 text-xs font-semibold text-white disabled:opacity-50">{busy === row.id ? 'Saving…' : 'Arrived'}</button></div>
      </li>)}
    </ul>}
  </section>;
};
