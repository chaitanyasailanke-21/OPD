import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, Building2, RefreshCw, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { normalizeVisitSuffix, sortTransferQueue } from '../../services/transfers';
import { supabaseRpcMessage } from '../../services/supabaseRpcMessage';

interface VisitLookup {
  id: string; visit_code: string; display_name: string | null; age_years: number | null;
  level: string | null; department: string | null; stage: string;
}
interface TransferRow {
  id: string; reference_no: string; visit_id: string; visit_code: string; patient_name: string;
  patient_age: number | null; triage_level: number; origin_hospital: string; target_hospital: string;
  clinical_indication: string; transport_mode: string; status: string; created_at: string; exited_at: string | null;
}

const modes = ['Advanced Life Support (ALS)', 'Basic Life Support (BLS)', 'Critical Care Transport (CCT)', 'Standard Medical Van'];
const LOCAL_HOSPITAL = 'Chandrapuri District Hospital';
const levelValue = (value: string | null) => Number(value ?? '');
const dateTime = (value: string | null) => value ? new Date(value).toLocaleString() : '—';

export const TransfersPage: React.FC = () => {
  const [suffix, setSuffix] = useState('');
  const [visit, setVisit] = useState<VisitLookup | null>(null);
  const [target, setTarget] = useState('');
  const [indication, setIndication] = useState('');
  const [mode, setMode] = useState(modes[1]);
  const [rows, setRows] = useState<TransferRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [view, setView] = useState<'outgoing' | 'incoming'>('outgoing');

  const reload = useCallback(async () => {
    if (!supabase) { setMessage('Transfers need an active staff database connection.'); setLoading(false); return; }
    const { data, error } = await supabase.from('transfer_requests')
      .select('id,reference_no,visit_id,visit_code,patient_name,patient_age,triage_level,origin_hospital,target_hospital,clinical_indication,transport_mode,status,created_at,exited_at');
    if (error) { setMessage('Could not load transfer requests. Apply the transfers SQL migration and check staff access.'); setLoading(false); return; }
    setRows(sortTransferQueue((data ?? []) as TransferRow[])); setMessage(''); setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel('transfer-requests-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transfer_requests' }, () => { void reload(); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [reload]);

  const lookupVisit = async (event: React.FormEvent) => {
    event.preventDefault(); setMessage(''); setVisit(null);
    const cleanSuffix = normalizeVisitSuffix(suffix);
    if (!cleanSuffix) { setMessage('Enter the numeric part after OPD-.'); return; }
    if (!supabase) { setMessage('Patient lookup needs an active staff database connection.'); return; }
    setBusy(true);
    const code = `OPD-${cleanSuffix}`;
    const { data, error } = await supabase.from('visits')
      .select('id,visit_code,display_name,age_years,level,department,stage')
      .eq('visit_code', code).maybeSingle();
    setBusy(false);
    if (error || !data) { setMessage(`No visit was found for ${code}. Check the number and try again.`); return; }
    setVisit(data as VisitLookup);
  };

  const createRequest = async (event: React.FormEvent) => {
    event.preventDefault(); setMessage('');
    if (!supabase || !visit) return;
    if (levelValue(visit.level) < 1 || levelValue(visit.level) > 5) { setMessage('This visit has no saved triage level. Complete triage before requesting transfer.'); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('create_transfer_request', {
      p_visit: visit.id, p_target_hospital: target.trim(), p_indication: indication.trim(), p_transport_mode: mode,
    });
    setBusy(false);
    if (error) { setMessage(error.message.includes('active transfer') ? 'This visit already has an active transfer request.' : supabaseRpcMessage(error, 'create_transfer_request', 'FULL_CODE/supabase/005_transfers_and_exit_logs.sql') ?? 'Could not create the transfer request. Check required details and staff access.'); return; }
    const row = Array.isArray(data) ? data[0] : data;
    setMessage(`Transfer request ${row?.reference_no ?? ''} created. Priority is copied from the saved triage level.`);
    setVisit(null); setSuffix(''); setTarget(''); setIndication('');
    await reload();
  };

  const changeStatus = async (row: TransferRow, status: string) => {
    if (!supabase) return;
    setBusy(true); setMessage('');
    const { data, error } = await supabase.rpc('set_transfer_status', { p_transfer: row.id, p_status: status });
    setBusy(false);
    if (error) { setMessage(supabaseRpcMessage(error, 'set_transfer_status', 'FULL_CODE/supabase/005_transfers_and_exit_logs.sql') ?? 'That transfer status could not be saved. Refresh and review its current state.'); return; }
    if (data !== true) { setMessage('That transfer status is not allowed from its current state. Refresh and review the request.'); return; }
    setMessage(status === 'in_transit' ? `${row.visit_code} marked in transit; its exit was recorded in Logs.` : 'Transfer status updated.');
    await reload();
  };

  const orderedRows = useMemo(() => sortTransferQueue(rows), [rows]);
  const visibleRows = orderedRows.filter(row => view === 'incoming'
    ? row.target_hospital.trim().toLocaleLowerCase() === LOCAL_HOSPITAL.toLocaleLowerCase()
      && row.origin_hospital.trim().toLocaleLowerCase() !== LOCAL_HOSPITAL.toLocaleLowerCase()
    : row.origin_hospital.trim().toLocaleLowerCase() === LOCAL_HOSPITAL.toLocaleLowerCase()
      && row.target_hospital.trim().toLocaleLowerCase() !== LOCAL_HOSPITAL.toLocaleLowerCase());

  return <main className="space-y-5">
    <header><h1 className="text-2xl font-semibold text-text">Hospital transfers</h1><p className="mt-1 text-sm text-text-muted">From Chandrapuri District Hospital · requests are ordered by saved triage level, with Level 1 first. A clinician decides whether and when to transfer.</p><p className="mt-1 text-xs text-text-muted">Decision support only. A clinician decides.</p></header>
    <section className="space-y-4 rounded-lg border border-border bg-surface p-4">
      <h2 className="font-semibold">Create a transfer request</h2>
      <form onSubmit={lookupVisit} className="flex flex-wrap items-end gap-2">
        <label className="block min-w-[240px] flex-1 text-sm">Patient visit ID
          <span className="mt-1 flex min-h-11 overflow-hidden rounded-lg border border-border bg-background focus-within:ring-2 focus-within:ring-primary"><span className="flex items-center border-r border-border bg-surface-muted px-3 font-mono text-sm">OPD-</span><input inputMode="text" aria-label="Patient visit number after OPD prefix" autoComplete="off" maxLength={8} value={suffix} onChange={event => setSuffix(normalizeVisitSuffix(event.target.value))} placeholder="Enter number" className="min-w-0 flex-1 bg-transparent px-3 font-mono text-sm outline-none" /></span>
        </label>
        <button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold disabled:opacity-50"><Search size={16}/>{busy ? 'Looking up…' : 'Find patient'}</button>
      </form>
      {visit && <form onSubmit={createRequest} className="space-y-3 rounded-lg border border-border bg-surface-muted p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{visit.display_name || 'Patient'} · {visit.age_years ?? 'Age unknown'}</p><p className="font-mono text-sm">{visit.visit_code}</p><p className="text-sm text-text-muted">{visit.department || 'Department pending'} · {visit.stage}</p></div><span className="rounded-full border border-border bg-surface px-3 py-1 text-sm font-bold">{visit.level ? `Level ${visit.level}` : 'No triage level'}</span></div>
        <p className="text-xs text-text-muted">Transfer queue priority is based on this saved triage level. Lower level number means higher urgency.</p>
        <label className="block text-sm">Destination hospital<input required minLength={2} maxLength={120} value={target} onChange={event => setTarget(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" placeholder="Hospital name" /></label>
        <label className="block text-sm">Clinical reason for transfer<textarea required minLength={5} maxLength={1000} rows={2} value={indication} onChange={event => setIndication(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" placeholder="Why is transfer being requested?" /></label>
        <label className="block text-sm">Transport<select value={mode} onChange={event => setMode(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3">{modes.map(item => <option key={item}>{item}</option>)}</select></label>
        <button disabled={busy} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Create transfer request'}</button>
      </form>}
    </section>
    {message && <p role="status" className="rounded-lg border border-border bg-surface p-3 text-sm">{message}</p>}
    <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">{view === 'incoming' ? 'Incoming referral acceptance' : 'Outgoing transfer queue'}</h2><p className="text-xs text-text-muted">Sorted by triage urgency, then request time.</p></div><button type="button" onClick={() => { setLoading(true); void reload(); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm"><RefreshCw size={15}/> Refresh</button></div>
      <div className="flex gap-2" role="tablist" aria-label="Transfer direction"><button type="button" role="tab" aria-selected={view === 'outgoing'} onClick={() => setView('outgoing')} className={`min-h-10 rounded-lg border px-3 text-sm ${view === 'outgoing' ? 'border-primary bg-primary text-white' : 'border-border'}`}>Outgoing</button><button type="button" role="tab" aria-selected={view === 'incoming'} onClick={() => setView('incoming')} className={`min-h-10 rounded-lg border px-3 text-sm ${view === 'incoming' ? 'border-primary bg-primary text-white' : 'border-border'}`}>Incoming to Chandrapuri</button></div>
      {view === 'incoming' && <p className="rounded-lg border border-border bg-surface-muted p-3 text-xs text-text-muted">Only referrals already delivered to this shared transfer database appear here. External hospital connectivity and sender authentication are not configured in this prototype.</p>}
      {loading ? <p className="py-5 text-sm text-text-muted">Loading transfer requests…</p> : visibleRows.length === 0 ? <p className="py-5 text-sm text-text-muted">{view === 'incoming' ? 'No incoming referrals have been received.' : 'No outgoing transfer requests yet.'}</p> : <ol className="space-y-3">{visibleRows.map((row, index) => <li key={row.id} className={`rounded-lg border p-3 ${index === 0 && ['pending_review','accepted'].includes(row.status) ? 'border-primary/50 bg-primary/5' : 'border-border'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-text-muted">{row.reference_no}</span><span className="rounded-full border border-border px-2 py-0.5 text-xs font-bold">Level {row.triage_level}</span><span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs">{row.status.replaceAll('_',' ')}</span>{index === 0 && ['pending_review','accepted'].includes(row.status) && <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><ArrowDown size={13}/> Next by triage priority</span>}</div><p className="mt-2 font-semibold">{row.patient_name} · {row.visit_code}</p><p className="text-sm text-text-muted">{row.origin_hospital} → {row.target_hospital}</p><p className="mt-1 text-sm">{row.clinical_indication}</p><p className="mt-1 text-xs text-text-muted">{row.transport_mode} · requested {dateTime(row.created_at)}{row.exited_at ? ` · exited ${dateTime(row.exited_at)}` : ''}</p></div><Building2 className="shrink-0 text-primary" size={20}/></div>
        <div className="mt-3 flex flex-wrap gap-2">{row.status === 'pending_review' && view === 'incoming' && <><button disabled={busy} onClick={() => void changeStatus(row,'accepted')} className="min-h-10 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50">Accept referral</button><button disabled={busy} onClick={() => void changeStatus(row,'declined')} className="min-h-10 rounded-lg border border-border px-3 text-xs disabled:opacity-50">Decline</button></>}{row.status === 'pending_review' && view === 'outgoing' && <button disabled={busy} onClick={() => void changeStatus(row,'cancelled')} className="min-h-10 rounded-lg border border-border px-3 text-xs disabled:opacity-50">Cancel request</button>}{row.status === 'accepted' && view === 'outgoing' && <><button disabled={busy} onClick={() => void changeStatus(row,'in_transit')} className="min-h-10 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50">Mark in transit</button><button disabled={busy} onClick={() => void changeStatus(row,'cancelled')} className="min-h-10 rounded-lg border border-border px-3 text-xs disabled:opacity-50">Cancel</button></>}{row.status === 'in_transit' && <button disabled={busy} onClick={() => void changeStatus(row,'completed')} className="min-h-10 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50">Mark transfer complete</button>}</div>
      </li>)}</ol>}
    </section>
  </main>;
};
