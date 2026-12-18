import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BedDouble, Clock, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { supabaseRpcMessage } from '../../services/supabaseRpcMessage';

interface Bed {
  id: string; ward: string; row_label: string | null; label: string; care_level: string;
  equipment: string[]; enabled: boolean; status: 'free' | 'held' | 'occupied' | 'cleaning';
  held_by: string | null; held_by_name: string | null; held_until: string | null; visit_id: string | null;
}
interface Visit {
  id: string; display_name: string | null; age_years: number | null; age_months: number | null;
  sex: string | null; level: string | number | null; department: string | null;
  complaint: string | null; red_flags: string[]; created_at: string; stage: string;
}

const recommendation = (level: Visit['level']): string[] => {
  const n = String(level).toUpperCase() === 'ABSTAIN' ? 2 : Number(level);
  if (n === 1) return ['resuscitation', 'icu'];
  if (n === 2) return ['hdu', 'emergency'];
  if (n === 3) return ['general', 'observation'];
  return ['general', 'observation'];
};

function recommendationLabel(level: Visit['level']): string {
  const n = String(level).toUpperCase() === 'ABSTAIN' ? 2 : Number(level);
  if (n === 1) return 'Resuscitation Ward (Monitor + O₂) or ICU';
  if (n === 2) return 'HDU or Emergency';
  if (n === 3) return 'General Ward or Observation';
  return 'General Ward or Observation';
}

function patientLabel(visit: Visit): string {
  const age = visit.age_years !== null ? `${visit.age_years}y` : visit.age_months !== null ? `${visit.age_months}mo` : 'age unknown';
  const sex = visit.sex === 'F' ? 'F' : visit.sex === 'M' ? 'M' : '';
  return `${visit.display_name || 'Patient'} (${age}${sex})`;
}

function levelLabel(level: Visit['level']): string {
  return String(level).toUpperCase() === 'ABSTAIN' ? 'Nurse review' : `Level ${level ?? 'pending'}`;
}

export const RealtimeBedBoardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [beds, setBeds] = useState<Bed[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [selectedVisit, setSelectedVisit] = useState('');
  const [heldBed, setHeldBed] = useState('');
  const [heldForVisit, setHeldForVisit] = useState('');
  const [activeWard, setActiveWard] = useState('');
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const selected = visits.find(visit => visit.id === selectedVisit);

  const reload = useCallback(async () => {
    if (!supabase) { setMessage('Bed data is unavailable until Supabase is configured.'); return; }
    const client = supabase;
    const [{ data: bedRows, error: bedError }, { data: visitRows, error: visitError }] = await Promise.all([
      client.from('beds').select('id,ward,row_label,label,care_level,equipment,enabled,status,held_by,held_by_name,held_until,visit_id').order('ward').order('row_label').order('label'),
      client.from('visits').select('id,display_name,age_years,age_months,sex,level,department,complaint,red_flags,created_at,stage').order('created_at'),
    ]);
    if (bedError || visitError) { setMessage('Could not load beds or visits. Check staff access and the database schema.'); return; }
    setBeds((bedRows ?? []) as Bed[]);
    setVisits((visitRows ?? []) as Visit[]);
    setMessage('');
  }, []);

  useEffect(() => {
    void reload();
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    if (!supabase) return () => window.clearInterval(tick);
    const client = supabase;
    const channel = client.channel('beds-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'beds' }, () => { void reload(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => { void reload(); })
      .subscribe();
    return () => { window.clearInterval(tick); void client.removeChannel(channel); };
  }, [reload]);

  const wards = useMemo(() => [...new Set(beds.map(bed => bed.ward))], [beds]);
  const waitingVisits = visits.filter(visit => ['waiting', 'called'].includes(visit.stage));
  const selectedWard = wards.includes(activeWard) ? activeWard : wards[0] ?? '';
  const wardBeds = beds.filter(bed => bed.ward === selectedWard);
  const rows = [...new Set(wardBeds.map(bed => bed.row_label || '—'))];
  const recommended = selected ? recommendation(selected.level).map(value => value.toLowerCase()) : [];
  const isFree = (bed: Bed) => bed.enabled && (bed.status === 'free' || (bed.status === 'held' && bed.held_until !== null && Date.parse(bed.held_until) <= now));
  const heldBedRecord = beds.find(bed => bed.id === heldBed);
  const activeHold = heldBedRecord?.status === 'held' && heldBedRecord.held_until !== null && Date.parse(heldBedRecord.held_until) > now ? heldBedRecord : undefined;
  const holdSeconds = activeHold?.held_until ? Math.max(0, Math.ceil((Date.parse(activeHold.held_until) - now) / 1000)) : 0;
  const freeCount = beds.filter(isFree).length;
  const occupiedCount = beds.filter(bed => bed.status === 'occupied').length;
  const heldCount = beds.filter(bed => bed.status === 'held' && bed.held_until !== null && Date.parse(bed.held_until) > now).length;
  const heldVisit = visits.find(visit => visit.id === heldForVisit);

  useEffect(() => {
    if (!heldBed) {
      const ownActiveHold = beds.find(bed => bed.status === 'held' && bed.held_by === user?.id && bed.held_until !== null && Date.parse(bed.held_until) > now);
      if (ownActiveHold) setHeldBed(ownActiveHold.id);
      return;
    }
    if (heldBedRecord && !activeHold) {
      setHeldBed('');
      setHeldForVisit('');
      setMessage('The 90-second bed hold expired. Select a free bed to try again.');
    }
  }, [activeHold, beds, heldBed, heldBedRecord, now, user?.id]);

  const hold = async (bed: Bed) => {
    if (!supabase || !selected) { setMessage('Select a waiting patient before holding a bed.'); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('hold_bed', { p_bed: bed.id, p_name: user?.name ?? 'Staff' });
    setBusy(false);
    if (error) { setMessage(supabaseRpcMessage(error, 'hold_bed', 'FULL_CODE/supabase/008_staff_workflow_rpcs.sql') ?? 'Could not hold this bed. Refresh and verify staff access.'); return; }
    if (data !== true) { setMessage('This bed was taken by another staff member or is no longer available.'); return; }
    setHeldBed(bed.id);
    setHeldForVisit(selected.id);
    setMessage(`${bed.label} held for 90 seconds. Confirm or cancel.`);
    await reload();
  };

  const cancel = async () => {
    if (!supabase || !heldBed) return;
    setBusy(true);
    const { error } = await supabase.rpc('cancel_bed', { p_bed: heldBed });
    setBusy(false);
    if (error) { setMessage(supabaseRpcMessage(error, 'cancel_bed', 'FULL_CODE/supabase/008_staff_workflow_rpcs.sql') ?? 'Could not cancel this hold. Refresh and verify staff access.'); return; }
    await reload();
    setHeldBed(''); setHeldForVisit(''); setMessage('Bed hold cancelled.');
  };

  const confirm = async () => {
    const visitId = heldForVisit || selectedVisit;
    if (!supabase || !heldBed || !visitId) { setMessage('Select the patient for this bed hold before confirming.'); return; }
    setBusy(true);
    const { data, error } = await supabase.rpc('confirm_bed', { p_bed: heldBed, p_visit: visitId });
    setBusy(false);
    if (error) { setMessage(supabaseRpcMessage(error, 'confirm_bed', 'FULL_CODE/supabase/008_staff_workflow_rpcs.sql') ?? 'Could not confirm this bed. Refresh and verify staff access.'); setHeldBed(''); setHeldForVisit(''); await reload(); return; }
    if (data !== true) { setMessage('Hold expired or bed assignment failed.'); setHeldBed(''); setHeldForVisit(''); await reload(); return; }
    setHeldBed(''); setHeldForVisit(''); setMessage('Bed confirmed.'); setSelectedVisit(''); await reload();
  };

  return <main className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted px-3 py-2 text-xs">
      <span className="font-medium text-text">Decision support only. A clinician decides.</span>
      <span className="inline-flex items-center gap-1 text-text-muted"><Clock size={13}/>Bed holds expire after 90 seconds</span>
    </div>

    <section className="flex flex-wrap items-start justify-between gap-3" aria-labelledby="bed-board-heading">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 id="bed-board-heading" className="text-xl font-semibold text-text">OPD Bed Board</h1><p className="mt-1 max-w-3xl text-xs text-text-muted">Choose a waiting patient before holding a free bed. Ward tabs remain selectable without a patient; occupied beds open patient details.</p></div><div className="flex gap-2"><button type="button" onClick={() => void reload()} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs"><RefreshCw size={14}/> Refresh</button>{user?.role === 'Admin' && <Link to="/staff/bed-setup" className="inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white">Bed setup</Link>}</div></div>
      <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface p-2 text-[11px]" aria-label="Bed status legend">
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-sm border border-green-300 bg-green-100"/>Free ({freeCount})</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-sm border border-red-300 bg-red-100"/>Occupied ({occupiedCount})</span>
        <span className="flex items-center gap-1"><i className="h-3 w-3 rounded-sm border border-slate-400 bg-slate-200"/>Held ({heldCount})</span>
      </div>
    </section>

    <div className="grid gap-3 lg:grid-cols-12">
      <section className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="waiting-patient-select" className="text-xs font-semibold text-text">Select waiting patient</label><span className="text-xs text-primary">Recommended: {selected ? recommendationLabel(selected.level) : 'select a patient'}</span></div>
        <select id="waiting-patient-select" value={selectedVisit} onChange={event => setSelectedVisit(event.target.value)} disabled={waitingVisits.length === 0} className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-xs text-text disabled:text-text-muted">
          <option value="">{waitingVisits.length === 0 ? 'No waiting patients' : 'Choose a waiting patient'}</option>
          {waitingVisits.map(visit => <option key={visit.id} value={visit.id}>{patientLabel(visit)} · {levelLabel(visit.level)} · {visit.department || visit.complaint || visit.stage}</option>)}
        </select>
      </section>

      <section aria-live="polite" className="flex min-w-0 flex-col justify-between gap-2 rounded-lg border border-border bg-surface p-3 lg:col-span-5">
        <div className="flex items-center justify-between gap-2"><div className="min-w-0"><span className="block text-[10px] text-text-muted">Active Bed Hold</span><strong className="block truncate text-sm text-text">{activeHold ? `${activeHold.label} (${activeHold.ward})` : 'None'}</strong></div><span className="shrink-0 font-mono text-xs text-primary">{activeHold ? `${holdSeconds}s remaining` : 'No active hold'}</span></div>
        {activeHold && heldVisit && <p className="text-[10px] text-text-muted">Reserved for {patientLabel(heldVisit)}</p>}
        <div className="flex items-center gap-2"><button type="button" disabled={busy || !activeHold || !(heldForVisit || selectedVisit)} onClick={() => void confirm()} className="min-h-10 flex-1 rounded-lg bg-primary px-3 text-xs font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Confirm bed'}</button><button type="button" disabled={busy || !activeHold} onClick={() => void cancel()} className="min-h-10 rounded-lg border border-border px-3 text-xs disabled:opacity-50">Cancel hold</button></div>
      </section>
    </div>

    {message && <p role="status" className="rounded-lg border border-border bg-surface p-2 text-xs text-text-muted">{message}</p>}
    {beds.length === 0 ? <div className="rounded-lg border border-border bg-surface p-6 text-sm text-text-muted"><p>No bed records are available from the hospital database.</p>{user?.role === 'Admin' && <Link to="/staff/bed-setup" className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-white">Configure physical beds</Link>}</div> : <section aria-label="Ward selection and bed grid" className="rounded-lg border border-border bg-surface p-3">
      <div role="tablist" aria-label="Hospital wards" className="flex gap-2 overflow-x-auto border-b border-border pb-2">
        {wards.map(ward => {
          const wardRows = beds.filter(bed => bed.ward === ward);
          const selectedTab = selectedWard === ward;
          return <button key={ward} type="button" role="tab" aria-selected={selectedTab} onClick={() => setActiveWard(ward)} className={`min-h-9 shrink-0 rounded-lg border px-2.5 text-[11px] font-semibold ${selectedTab ? 'border-primary bg-primary text-white' : 'border-border bg-surface-muted text-text'}`}>
            {ward} <span className="ml-1 font-mono text-[10px]">{wardRows.filter(isFree).length}/{wardRows.length} free</span>
          </button>;
        })}
      </div>

      {selectedWard && <div role="tabpanel" aria-label={`${selectedWard} beds`} className="pt-3">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2"><h2 className="text-base font-semibold text-text">{selectedWard}</h2><span className="text-[10px] text-text-muted">{[...new Set(wardBeds.flatMap(bed => bed.equipment ?? []))].join(' · ') || 'Equipment not listed'} · {wardBeds.length} beds</span></div>
        <div className="space-y-3">
          {rows.map((row, rowIndex) => <React.Fragment key={row}>
            <div className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-2"><span className="pt-2 text-xs font-semibold text-text-muted">{row}</span><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {wardBeds.filter(bed => (bed.row_label || '—') === row).map(bed => {
                const free = isFree(bed);
                const occupant = visits.find(visit => visit.id === bed.visit_id);
                const isRecommended = Boolean(selected && recommended.includes(bed.care_level.toLowerCase()));
                const seconds = bed.held_until ? Math.max(0, Math.ceil((Date.parse(bed.held_until) - now) / 1000)) : 0;
                const visibleStatus = !bed.enabled ? 'Disabled' : bed.status === 'held' && seconds > 0 ? `Held (${seconds}s)` : free ? 'Free · Click to hold' : bed.status === 'cleaning' ? 'Cleaning' : 'Occupied';
                const details = bed.status === 'occupied'
                  ? `${occupant ? patientLabel(occupant) : 'Patient details unavailable'} · ${levelLabel(occupant?.level ?? null)} · ${occupant?.created_at ? new Date(occupant.created_at).toLocaleString() : 'arrival time unavailable'}${occupant?.red_flags?.length ? ` · ${occupant.red_flags.join(', ')}` : ''}`
                  : bed.status === 'held' ? `${bed.held_by_name || 'Staff'} · ${seconds}s remaining · ${bed.visit_id || 'Bed reserved'}`
                    : `${bed.ward} · ${bed.care_level} · ${(bed.equipment ?? []).join(', ') || 'No equipment listed'}`;
                return <button key={bed.id} type="button" disabled={busy || (!free && bed.status !== 'occupied')} onClick={() => { if (bed.status === 'occupied' && bed.visit_id) navigate(`/staff/patients/${bed.visit_id}`); else if (free) void hold(bed); }} aria-label={`${bed.label}, ${visibleStatus}${isRecommended ? ', recommended for selected patient' : ''}`} title={details} className={`min-h-[72px] w-full rounded-lg border p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${free ? 'border-green-300 bg-green-100 text-green-950' : bed.status === 'held' && seconds > 0 ? 'border-slate-400 bg-slate-200 text-slate-800' : bed.status === 'occupied' ? 'border-red-300 bg-red-100 text-red-950' : 'border-border bg-surface-muted text-text-muted'} ${isRecommended ? 'ring-2 ring-primary' : ''}`}>
                  <span className="block truncate font-mono text-[10px] font-semibold">{bed.label}</span><span className="mt-1 block text-[10px] font-medium">{bed.status === 'occupied' ? 'Occupied' : visibleStatus}</span>
                  <span className="mt-0.5 block truncate text-[10px]">{bed.status === 'occupied' ? occupant?.display_name || 'Patient' : bed.status === 'held' ? bed.held_by_name || 'Held by staff' : free ? 'Click to hold' : bed.care_level}</span>
                </button>;
              })}
            </div></div>
            {rowIndex < rows.length - 1 && <div className="border-b border-dashed border-border py-1 text-center text-[9px] text-text-muted">Central Nursing Aisle</div>}
          </React.Fragment>)}
        </div>
      </div>}
    </section>}
    <p className="text-[10px] text-text-muted">Select a waiting patient, then choose a free bed. Occupied beds open the patient record. Decision support only. A clinician decides.</p>
  </main>;
};
