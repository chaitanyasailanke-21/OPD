import React, { useCallback, useEffect, useState } from 'react';
import { Clock, ArrowRight, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_WAIT_CAPS, QUEUE_STAGES, queueDeadline, queueLevel, sortFairQueue, waitCapMinutes, type QueueStage, type QueueWaitCaps } from '../../triage/queueOrder';

interface Visit { id: string; display_name: string | null; age_years: number | null; level: string | number | null; department: string | null; complaint: string | null; stage: QueueStage; created_at: string; stage_changed_at: string; reasons: unknown; }

export const RealtimeQueuePage: React.FC = () => {
  const { user } = useAuth();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [moving, setMoving] = useState<string | null>(null);
  const [caps, setCaps] = useState<QueueWaitCaps>(DEFAULT_WAIT_CAPS);
  const refresh = useCallback(async () => {
    if (!supabase) { setError('Queue data is unavailable until Supabase is configured.'); setLoading(false); return; }
    const { data, error: queryError } = await supabase.from('visits').select('id,display_name,age_years,level,department,complaint,stage,created_at,stage_changed_at,reasons').order('created_at', { ascending: true });
    if (queryError) { setError('Could not load visits. Check the staff session and database policy.'); setLoading(false); return; }
    setVisits((data ?? []) as Visit[]);
    const { data: capRow } = await supabase.from('settings').select('value').eq('key', 'queue_wait_caps').maybeSingle();
    if (capRow?.value && typeof capRow.value === 'object') setCaps({ ...DEFAULT_WAIT_CAPS, ...(capRow.value as Partial<QueueWaitCaps>) });
    setError('');
    setLoading(false);
  }, []);
  useEffect(() => {
    void refresh();
    const tick = window.setInterval(() => setNow(Date.now()), 30_000);
    if (!supabase) return () => window.clearInterval(tick);
    const client = supabase;
    const channel = client.channel('visits-queue-live').on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => { void refresh(); }).subscribe();
    const settingsChannel = client.channel('queue-settings-live').on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => { void refresh(); }).subscribe();
    return () => { window.clearInterval(tick); void client.removeChannel(channel); void client.removeChannel(settingsChannel); };
  }, [refresh]);

  const move = async (visit: Visit, stage: QueueStage) => {
    if (!supabase) return;
    setMoving(visit.id);
    const reasons: Record<string, unknown> = visit.reasons && typeof visit.reasons === 'object' && !Array.isArray(visit.reasons)
      ? { ...(visit.reasons as Record<string, unknown>) }
      : { trace: Array.isArray(visit.reasons) ? visit.reasons : [] };
    if (stage === 'with_doctor') {
      reasons.consult_start_timestamp = new Date().toISOString();
      reasons.consultation_minutes = null;
    } else if (visit.stage === 'with_doctor' && typeof reasons.consult_start_timestamp === 'string') {
      reasons.consultation_minutes = Math.max(0, Math.floor((Date.now() - Date.parse(reasons.consult_start_timestamp)) / 60000));
    }
    const { error: metadataError } = await supabase.from('visits').update({ reasons }).eq('id', visit.id);
    if (metadataError) { setMoving(null); setError('Could not save consultation timing.'); return; }
    const { error: rpcError } = await supabase.rpc('set_visit_stage', { p_visit: visit.id, p_stage: stage, p_actor_name: user?.name ?? 'Staff' });
    setMoving(null);
    if (rpcError) { setError('Could not update the visit stage.'); return; }
    await refresh();
  };

  return <main className="space-y-4"><header><h1 className="text-2xl font-semibold text-text">Visit queue</h1><p className="mt-1 text-sm text-text-muted">Seven journey stages · overdue visits move ahead by oldest deadline · updated every 30 seconds</p><p className="mt-1 text-xs text-text-muted">Targets: Level 2 {caps.level2} min · Level 3 {caps.level3} min · Levels 4–5 {caps.level4And5} min. Decision support only. A clinician decides.</p></header>
    {error && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {loading ? <p className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16}/>Loading visits…</p> : visits.length === 0 ? <p className="rounded-lg border border-border bg-surface p-6 text-sm text-text-muted">No visits in the queue.</p> : <div className="grid gap-3 overflow-x-auto pb-3 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">{QUEUE_STAGES.map((stage, stageIndex) => {
      const rows = sortFairQueue(visits.filter(visit => visit.stage === stage.id), now, caps);
      return <section key={stage.id} aria-label={`${stage.label} stage`} className="min-w-[230px] rounded-lg border border-border bg-surface p-3"><h2 className="flex items-center justify-between font-semibold text-text">{stage.label}<span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs">{rows.length}</span></h2><ul className="mt-3 space-y-2">{rows.map(visit => {
        const level = queueLevel(visit.level); const deadline = queueDeadline(visit, caps); const overdue = level !== 1 && deadline <= now; const elapsed = Math.max(0, Math.floor((now - Date.parse(visit.created_at)) / 60_000));
        return <li key={visit.id} className={`rounded-lg border p-3 ${overdue ? 'border-red-500 bg-red-50 dark:bg-red-950/20' : 'border-border'}`}><div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{visit.display_name || 'DEMO visit'} <span className="font-normal text-text-muted">· {visit.age_years ?? '—'}</span></p><span className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-bold">L{level}</span></div><p className="mt-1 text-xs text-text-muted">{visit.department || 'Department pending'}</p><p className="mt-2 line-clamp-2 text-xs">{visit.complaint || 'Complaint pending'}</p><p className={`mt-2 flex items-center gap-1 text-xs ${overdue ? 'font-semibold text-red-700' : 'text-text-muted'}`}><Clock size={13}/>{elapsed} min {overdue ? `· overdue (${waitCapMinutes(visit.level, caps)} min target)` : ''}</p>{stageIndex < QUEUE_STAGES.length - 1 && <button type="button" disabled={moving === visit.id} onClick={() => void move(visit, QUEUE_STAGES[stageIndex + 1].id)} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1 rounded-lg bg-primary px-2 text-xs font-semibold text-white disabled:opacity-50">{moving === visit.id ? 'Saving…' : `Move to ${QUEUE_STAGES[stageIndex + 1].label}`}<ArrowRight size={13}/></button>}{stage.id === 'completed' && <button type="button" disabled={moving === visit.id} onClick={() => void move(visit, 'left')} className="mt-3 min-h-10 w-full rounded-lg border border-border px-2 text-xs">Mark left</button>}</li>;
      })}</ul></section>;
    })}</div>}</main>;
};
