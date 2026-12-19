import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Loader2, Search, UserPlus } from 'lucide-react';
import { localApi } from '../../lib/localApi';
import { useAuth } from '../../context/AuthContext';
import { localApiMessage } from '../../services/localApiMessage';
import { DEFAULT_WAIT_CAPS, QUEUE_STAGES, queueDeadline, queueLevel, sortFairQueue, validateWaitCaps, waitCapMinutes, type QueueStage, type QueueWaitCaps } from '../../triage/queueOrder';

interface Visit {
  id: string;
  display_name: string | null;
  age_years: number | null;
  age_months: number | null;
  sex: string | null;
  level: string | number | null;
  department: string | null;
  complaint: string | null;
  stage: QueueStage;
  doctor_slot_id: number | null;
  created_at: string;
  stage_changed_at: string;
  reasons: unknown;
}

interface PreArrival {
  id: string;
  case_code: string;
  created_at: string;
  name: string;
  age: number | null;
  description: string | null;
  emergency_types: string[];
  provisional_level: string | null;
  travel_mode: string | null;
}

const BOARD_COLUMNS = [
  { id: 'on_the_way', label: 'On the way', stages: ['on_the_way'] as QueueStage[] },
  { id: 'waiting', label: 'Waiting', stages: ['waiting', 'called'] as QueueStage[] },
  { id: 'with_doctor', label: 'At doctor', stages: ['with_doctor'] as QueueStage[] },
  { id: 'in_bed', label: 'In bed', stages: ['in_bed'] as QueueStage[] },
  { id: 'completed', label: 'Completed', stages: ['completed'] as QueueStage[] },
  { id: 'left', label: 'Left & Logged', stages: ['left'] as QueueStage[] },
];

const NEXT_STAGE: Partial<Record<QueueStage, QueueStage>> = {
  on_the_way: 'waiting',
  waiting: 'called',
  called: 'with_doctor',
  with_doctor: 'in_bed',
  in_bed: 'completed',
  completed: 'left',
};

function stageAction(stage: QueueStage): string {
  if (stage === 'waiting') return 'Call patient';
  if (stage === 'called') return 'To doctor';
  return `To ${QUEUE_STAGES.find(item => item.id === NEXT_STAGE[stage])?.label ?? 'next stage'}`;
}

function consultationMinutes(reasons: unknown, now: number): number | null {
  if (!reasons || typeof reasons !== 'object' || Array.isArray(reasons)) return null;
  const started = (reasons as Record<string, unknown>).consult_start_timestamp;
  if (typeof started !== 'string') return null;
  const timestamp = Date.parse(started);
  return Number.isFinite(timestamp) ? Math.max(0, Math.floor((now - timestamp) / 60_000)) : null;
}

function visitCode(visit: Visit): string {
  if (visit.reasons && typeof visit.reasons === 'object' && !Array.isArray(visit.reasons)) {
    const code = (visit.reasons as Record<string, unknown>).visit_code;
    if (typeof code === 'string' && code.trim()) return code;
  }
  // Use the database visit key as a reference when no OPD code is stored.
  return `Visit ${visit.id.slice(0, 8).toUpperCase()}`;
}

function ageLabel(visit: Visit): string {
  const sex = visit.sex === 'F' ? 'F' : visit.sex === 'M' ? 'M' : '';
  if (visit.age_years !== null) return `${visit.age_years}${sex}`;
  if (visit.age_months !== null) return `${visit.age_months}mo${sex}`;
  return 'Age unknown';
}

export const RealtimeQueuePage: React.FC = () => {
  const { user } = useAuth();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [preArrivals, setPreArrivals] = useState<PreArrival[]>([]);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [preArrivalError, setPreArrivalError] = useState('');
  const [moving, setMoving] = useState<string | null>(null);
  const [arriving, setArriving] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [caps, setCaps] = useState<QueueWaitCaps>(DEFAULT_WAIT_CAPS);
  const [doctorCount, setDoctorCount] = useState(0);
  const [doctorCountDraft, setDoctorCountDraft] = useState('0');
  const [savingDoctorCount, setSavingDoctorCount] = useState(false);

  const refresh = useCallback(async () => {
    if (!localApi) {
      setError('Queue data is unavailable until local database API is ready.');
      setLoading(false);
      return;
    }
    const [visitResult, arrivalResult, capResult, doctorResult] = await Promise.all([
      localApi.from('visits').select('id,display_name,age_years,age_months,sex,level,department,complaint,stage,doctor_slot_id,created_at,stage_changed_at,reasons').order('created_at', { ascending: true }),
      localApi.from('pre_arrival').select('id,case_code,created_at,name,age,description,emergency_types,provisional_level,travel_mode').eq('arrived', false).order('created_at', { ascending: true }),
      localApi.from('settings').select('value').eq('key', 'queue_wait_caps').maybeSingle(),
      localApi.rpc('get_doctor_roster'),
    ]);
    if (visitResult.error) {
      setError('Could not load visits. Check the staff session and database policy.');
      setLoading(false);
      return;
    }
    setVisits((visitResult.data ?? []) as Visit[]);
    if (arrivalResult.error) {
      setPreArrivalError('Pre-arrival notices are unavailable.');
    } else {
      setPreArrivals((arrivalResult.data ?? []) as PreArrival[]);
      setPreArrivalError('');
    }
    if (capResult.data?.value && typeof capResult.data.value === 'object') {
      const candidate = { ...DEFAULT_WAIT_CAPS, ...(capResult.data.value as Partial<QueueWaitCaps>) };
      if (validateWaitCaps(candidate)) setCaps(candidate);
    }
    if (!doctorResult.error && doctorResult.data && typeof doctorResult.data === 'object') {
      const count = Number((doctorResult.data as { count?: unknown }).count ?? 0);
      const safeCount = Number.isInteger(count) && count >= 0 && count <= 50 ? count : 0;
      setDoctorCount(safeCount);
      setDoctorCountDraft(String(safeCount));
    }
    setError('');
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const tick = window.setInterval(() => setNow(Date.now()), 30_000);
    if (!localApi) return () => window.clearInterval(tick);
    const client = localApi;
    const channel = client.channel('visits-queue-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pre_arrival' }, () => { void refresh(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, () => { void refresh(); })
      .subscribe();
    return () => { window.clearInterval(tick); void client.removeChannel(channel); };
  }, [refresh]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matchesVisit = (visit: Visit) => !normalizedQuery || [visitCode(visit), visit.display_name, visit.complaint, visit.department]
    .some(value => value?.toLocaleLowerCase().includes(normalizedQuery));
  const matchesArrival = (visit: PreArrival) => !normalizedQuery || [visit.case_code, visit.name, visit.description, ...visit.emergency_types]
    .some(value => value?.toLocaleLowerCase().includes(normalizedQuery));

  const visibleVisits = useMemo(() => visits.filter(matchesVisit), [visits, normalizedQuery]);
  const visibleArrivals = useMemo(() => preArrivals.filter(matchesArrival), [preArrivals, normalizedQuery]);
  const overdueCount = visibleVisits.filter(visit => {
    const level = queueLevel(visit.level);
    return level !== 1 && !['completed', 'left'].includes(visit.stage) && queueDeadline(visit, caps) <= now;
  }).length;
  const occupiedDoctors = visits.filter(visit => visit.stage === 'with_doctor').length;
  const freeDoctors = Math.max(doctorCount - occupiedDoctors, 0);

  const saveDoctorCount = async () => {
    const count = Number(doctorCountDraft);
    if (!localApi || !Number.isInteger(count) || count < 0 || count > 50) {
      setError('Enter a whole number from 0 to 50 for doctors on duty.');
      return;
    }
    setSavingDoctorCount(true);
    const { error: rosterError } = await localApi.rpc('set_doctor_count', { p_count: count });
    setSavingDoctorCount(false);
    if (rosterError) {
      setError(rosterError.code === '409'
        ? 'Doctor count is locked while any patient is with a doctor.'
        : 'Could not save today’s doctor count. Check the local API and staff session.');
      return;
    }
    setError('');
    await refresh();
  };

  const move = async (visit: Visit, next: QueueStage) => {
    if (!localApi) return;
    setMoving(visit.id);
    const reasons: Record<string, unknown> = visit.reasons && typeof visit.reasons === 'object' && !Array.isArray(visit.reasons)
      ? { ...(visit.reasons as Record<string, unknown>) }
      : { trace: Array.isArray(visit.reasons) ? visit.reasons : [] };
    if (next === 'with_doctor') {
      reasons.consult_start_timestamp = new Date().toISOString();
      reasons.consultation_minutes = null;
    } else if (visit.stage === 'with_doctor' && typeof reasons.consult_start_timestamp === 'string') {
      reasons.consultation_minutes = Math.max(0, Math.floor((Date.now() - Date.parse(reasons.consult_start_timestamp)) / 60_000));
    }
    const { error: metadataError } = await localApi.from('visits').update({ reasons }).eq('id', visit.id);
    if (metadataError) {
      setMoving(null);
      setError('Could not save consultation timing.');
      return;
    }
    const { data: updated, error: rpcError } = await localApi.rpc('set_visit_stage', { p_visit: visit.id, p_stage: next, p_actor_name: user?.name ?? 'Staff' });
    setMoving(null);
    if (rpcError) {
      setError(localApiMessage(rpcError) ?? 'Could not update the visit stage. Refresh the queue and retry.');
      return;
    }
    if (updated !== true) {
      setError('The visit stage did not change. Refresh the queue and confirm the visit is still active.');
      return;
    }
    await refresh();
  };

  const registerArrival = async (arrival: PreArrival) => {
    if (!localApi) return;
    setArriving(arrival.id);
    const { error: rpcError } = await localApi.rpc('arrive_prearrival', { p_case: arrival.id });
    setArriving(null);
    if (rpcError) {
      if (rpcError.code === 'PGRST202' || rpcError.code === '42883') {
        setError(localApiMessage(rpcError) ?? 'Could not register this arrival. Refresh the queue and verify staff access.');
      } else if (rpcError.code === '42501') {
        setError('Your staff session cannot register arrivals. Sign out and back in, and verify the Nurse/Admin role and pre-arrival policies.');
      } else if (rpcError.message.includes('Arrival case unavailable')) {
        setError('This arrival was already registered or is no longer available. Refresh the queue.');
      } else {
        setError('Could not register this arrival. Refresh the queue; if the issue continues, verify migration 007 and staff access.');
      }
      return;
    }
    await refresh();
  };

  const summary = [
    { label: 'On the way', count: visits.filter(visit => visit.stage === 'on_the_way').length + preArrivals.length, note: 'Incoming' },
    { label: 'Waiting', count: visits.filter(visit => ['waiting', 'called'].includes(visit.stage)).length, note: 'Ready for care' },
    { label: 'At doctor', count: visits.filter(visit => visit.stage === 'with_doctor').length, note: 'Consult' },
    { label: 'In bed', count: visits.filter(visit => visit.stage === 'in_bed').length, note: 'Admitted' },
    { label: 'Completed', count: visits.filter(visit => visit.stage === 'completed').length, note: 'Cleared' },
    { label: 'Left & Logged', count: visits.filter(visit => visit.stage === 'left').length, note: 'Logged' },
  ];

  return <main className="flex min-w-0 flex-col gap-3">
    <section className="rounded-lg border border-border bg-surface p-3.5" aria-labelledby="queue-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="queue-heading" className="text-lg font-semibold text-text">Visit queue</h1>
            {overdueCount > 0 && <span className="rounded bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-900">{overdueCount} overdue prioritized</span>}
          </div>
          <p className="mt-0.5 text-xs text-text-muted">Patient wait times are actively monitored and adjusted by the Triage team.</p>
        </div>
        <Link to="/staff/triage" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-primary px-3 text-xs font-semibold text-primary"><UserPlus size={14}/>New intake</Link>
      </div>
      <div className="mt-3 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map(item => <div key={item.label} className="min-w-0 rounded-lg border border-border bg-surface-muted p-2">
          <p className="flex items-center justify-between gap-1 text-[11px] text-text-muted"><span>{item.label}</span><span>{item.note}</span></p>
          <p className="mt-0.5 text-lg font-semibold leading-5 text-text">{item.count}</p>
        </div>)}
      </div>
    </section>

    <section className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-border bg-surface p-3" aria-label="Doctors on duty">
      <div>
        <h2 className="text-sm font-semibold text-text">Doctors on duty today</h2>
        <p className="mt-1 text-xs text-text-muted">{freeDoctors} free · {occupiedDoctors} seeing patients. Each doctor can have one patient at a time.</p>
      </div>
      <div className="flex items-end gap-2">
        <label className="text-xs text-text-muted">Number of doctors
          <input aria-label="Number of doctors on duty" type="number" min="0" max="50" step="1" value={doctorCountDraft} disabled={occupiedDoctors > 0 || savingDoctorCount} onChange={event => setDoctorCountDraft(event.target.value)} className="mt-1 min-h-10 w-28 rounded-lg border border-border bg-surface px-3 text-sm text-text disabled:opacity-60" />
        </label>
        <button type="button" onClick={() => void saveDoctorCount()} disabled={occupiedDoctors > 0 || savingDoctorCount || Number(doctorCountDraft) === doctorCount} className="min-h-10 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{savingDoctorCount ? 'Saving…' : 'Set today’s count'}</button>
      </div>
      {occupiedDoctors > 0 && <p className="w-full text-xs text-amber-800">The count is locked until every active consultation ends.</p>}
    </section>

    <label className="relative block max-w-md">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"/>
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Filter queue by visit ID, name, or complaint..." aria-label="Filter queue by visit ID, name, or complaint" className="min-h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"/>
    </label>

    {error && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {preArrivalError && <p role="status" className="text-xs text-text-muted">{preArrivalError}</p>}
    <section aria-label="Visit stages" className="min-w-0 pb-2">
      {loading ? <p className="flex items-center gap-2 rounded-lg border border-border bg-surface p-5 text-sm"><Loader2 className="animate-spin" size={16}/>Loading visits…</p> : <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {BOARD_COLUMNS.map(column => {
          const rows = sortFairQueue(visibleVisits.filter(visit => column.stages.includes(visit.stage)), now, caps);
          const preArrivalColumn = column.id === 'on_the_way' ? visibleArrivals : [];
          return <section key={column.id} aria-label={`${column.label} stage`} className="min-w-0 rounded-lg border border-border bg-surface p-1.5">
            <h2 className="flex min-h-8 items-center justify-between gap-1 border-b border-border pb-1 text-xs font-semibold text-text"><span className="truncate">{column.label}</span><span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px]">{rows.length + preArrivalColumn.length}</span></h2>
            <ul className="mt-1.5 space-y-1.5">
              {preArrivalColumn.map(arrival => <li key={arrival.id} className="rounded-md border border-border p-1.5">
                <p className="truncate font-mono text-[10px] text-text-muted">{arrival.case_code}</p>
                <p className="mt-0.5 truncate text-[11px] font-semibold text-text">{arrival.name}, {arrival.age ?? 'Age unknown'}</p>
                <p className="line-clamp-2 text-[10px] text-text-muted">{arrival.description || arrival.emergency_types.join(' · ') || 'Pre-arrival details'}</p>
                <p className="mt-1 text-[10px] text-text-muted">{arrival.provisional_level || 'Priority pending'} · {arrival.travel_mode || 'Travel mode unknown'}</p>
                <p className="mt-1 text-[10px] font-medium text-primary">Self-reported · unverified</p>
                <button type="button" disabled={arriving === arrival.id} onClick={() => void registerArrival(arrival)} className="mt-1 min-h-8 w-full rounded-md border border-primary px-1 text-[10px] font-semibold text-primary disabled:opacity-50">{arriving === arrival.id ? 'Registering…' : 'Arrived'}</button>
              </li>)}
              {rows.map(visit => {
                const level = queueLevel(visit.level);
                const deadline = queueDeadline(visit, caps);
                const overdue = level !== 1 && !['completed', 'left'].includes(visit.stage) && deadline <= now;
                const elapsed = Math.max(0, Math.floor((now - Date.parse(visit.created_at)) / 60_000));
                const consult = visit.stage === 'with_doctor' ? consultationMinutes(visit.reasons, now) : null;
                const nextStage = NEXT_STAGE[visit.stage];
                return <li key={visit.id} className={`rounded-md border p-1.5 ${overdue ? 'border-red-400 bg-red-50 dark:bg-red-950/20' : 'border-border'}`}>
                  <div className="flex items-start justify-between gap-1"><span className="truncate font-mono text-[10px] text-text-muted">{visitCode(visit)}</span><span className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${level <= 2 ? 'bg-red-100 text-red-800' : level === 3 ? 'bg-amber-100 text-amber-900' : 'bg-surface-muted text-text-muted'}`}>L{level} · {waitCapMinutes(visit.level, caps)}m</span></div>
                  {visit.stage === 'called' && <p className="mt-1 rounded bg-red-50 px-1 py-0.5 text-[9px] font-semibold text-red-800">Called · ready for doctor</p>}
                  {overdue && <p className="mt-1 text-[9px] font-semibold text-red-700">◷ {elapsed}m · Overdue</p>}
                  <p className="mt-1 line-clamp-2 text-[11px] font-semibold leading-tight text-text">{visit.display_name || 'Patient'} · {ageLabel(visit)}</p>
                  <p className="line-clamp-2 text-[10px] leading-tight text-text-muted">{visit.complaint || visit.department || 'Complaint pending'}</p>
                  {visit.stage === 'with_doctor' && <p className="mt-1 text-[9px] text-text-muted">Doctor {visit.doctor_slot_id ?? 'assigned'} · Consulting{consult !== null ? ` · ${consult}m` : ''}</p>}
                  {nextStage && <button type="button" disabled={moving === visit.id} onClick={() => void move(visit, nextStage)} className="mt-1.5 inline-flex min-h-8 w-full items-center justify-center gap-0.5 rounded-md bg-primary px-1 text-[10px] font-semibold text-white disabled:opacity-50">{moving === visit.id ? 'Saving…' : stageAction(visit.stage)}<ArrowRight size={11}/></button>}
                  {visit.stage === 'left' && <p className="mt-1 rounded bg-emerald-50 px-1 py-0.5 text-[9px] font-medium text-emerald-800">Exit logged</p>}
                </li>;
              })}
            </ul>
            {rows.length === 0 && preArrivalColumn.length === 0 && <p className="px-1 py-3 text-center text-[10px] text-text-muted">No visits in this stage.</p>}
          </section>;
        })}
      </div>}
    </section>
    <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[10px] text-text-muted"><span>A clinician decides.</span><span>Chandrapuri Government Hospital</span></footer>
  </main>;
};
