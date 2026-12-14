import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

interface Bed { id: string; ward: string; row_label: string | null; label: string; care_level: string; equipment: string[]; enabled: boolean; status: 'free' | 'held' | 'occupied' | 'cleaning'; held_by: string | null; held_by_name: string | null; held_until: string | null; visit_id: string | null }
interface Visit { id: string; display_name: string | null; age_years: number | null; level: string | number | null; red_flags: string[]; created_at: string; stage: string }

const recommendation = (level: Visit['level']) => {
  const n = String(level).toUpperCase() === 'ABSTAIN' ? 2 : Number(level);
  if (n === 1) return ['resuscitation', 'icu'];
  if (n === 2) return ['hdu', 'emergency'];
  if (n === 3) return ['general', 'observation'];
  return ['general', 'observation'];
};

export const RealtimeBedBoardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [beds, setBeds] = useState<Bed[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [selectedVisit, setSelectedVisit] = useState('');
  const [heldBed, setHeldBed] = useState('');
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const selected = visits.find(visit => visit.id === selectedVisit);
  const reload = useCallback(async () => {
    if (!supabase) { setMessage('Bed data is unavailable until Supabase is configured.'); return; }
    const client = supabase;
    const [{ data: bedRows, error: bedError }, { data: visitRows, error: visitError }] = await Promise.all([
      client.from('beds').select('id,ward,row_label,label,care_level,equipment,enabled,status,held_by,held_by_name,held_until,visit_id').order('ward').order('row_label').order('label'),
      client.from('visits').select('id,display_name,age_years,level,red_flags,created_at,stage').order('created_at'),
    ]);
    if (bedError || visitError) { setMessage('Could not load beds or waiting visits.'); return; }
    setBeds((bedRows ?? []) as Bed[]);
    setVisits((visitRows ?? []) as Visit[]);
    setMessage('');
  }, []);
  useEffect(() => {
    void reload();
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    if (!supabase) return () => window.clearInterval(tick);
    const client = supabase;
    const channel = client.channel('beds-live').on('postgres_changes', { event: '*', schema: 'public', table: 'beds' }, () => { void reload(); }).subscribe();
    const visitsChannel = client.channel('bed-visits-live').on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => { void reload(); }).subscribe();
    return () => { window.clearInterval(tick); void client.removeChannel(channel); void client.removeChannel(visitsChannel); };
  }, [reload]);
  const wards = useMemo(() => [...new Set(beds.map(bed => bed.ward))], [beds]);
  const waitingVisits = visits.filter(visit => ['waiting', 'called'].includes(visit.stage));
  const recommended = selected ? recommendation(selected.level).map(value => value.toLowerCase()) : [];
  const isFree = (bed: Bed) => bed.enabled && (bed.status === 'free' || (bed.status === 'held' && bed.held_until != null && Date.parse(bed.held_until) <= now));

  const hold = async (bed: Bed) => {
    if (!supabase || !selected) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('hold_bed', { p_bed: bed.id, p_name: user?.name ?? 'Staff' });
    setBusy(false);
    if (error || data !== true) { setMessage('This bed was taken by another staff member or is no longer available.'); return; }
    setHeldBed(bed.id);
    setMessage(`${bed.label} held for 90 seconds. Confirm or cancel.`);
    await reload();
  };
  const cancel = async () => {
    if (!supabase || !heldBed) return;
    setBusy(true); const { error } = await supabase.rpc('cancel_bed', { p_bed: heldBed }); setBusy(false);
    if (error) { setMessage('Could not cancel this hold.'); return; }
    setHeldBed(''); setMessage('Bed hold cancelled.'); await reload();
  };
  const confirm = async () => {
    if (!supabase || !heldBed || !selected) return;
    setBusy(true); const { data, error } = await supabase.rpc('confirm_bed', { p_bed: heldBed, p_visit: selected.id }); setBusy(false);
    if (error || data !== true) { setMessage('Hold expired or bed assignment failed.'); setHeldBed(''); await reload(); return; }
    setHeldBed(''); setMessage('Bed confirmed.'); setSelectedVisit(''); await reload();
  };

  return <main className="space-y-4"><header><h1 className="text-2xl font-semibold text-text">Bed board</h1><p className="mt-1 text-sm text-text-muted">Free beds are green, occupied beds red, and active holds grey. Holds expire after 90 seconds.</p></header>
    {message && <p role="status" className="rounded-lg border border-border bg-surface p-3 text-sm">{message}</p>}
    <div className="grid gap-4 xl:grid-cols-[280px_1fr]"><aside className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Waiting patients</h2>{waitingVisits.length === 0 ? <p className="mt-3 text-sm text-text-muted">No patients are waiting for a bed.</p> : <ul className="mt-3 space-y-2">{waitingVisits.map(visit => <li key={visit.id}><button type="button" onClick={() => setSelectedVisit(visit.id)} className={`w-full rounded-lg border p-3 text-left ${selectedVisit === visit.id ? 'border-primary bg-primary/5' : 'border-border'}`}><span className="block text-sm font-semibold">{visit.display_name || 'DEMO visit'} · {visit.age_years ?? '—'}</span><span className="mt-1 block text-xs text-text-muted">Level {visit.level ?? 'pending'} · {visit.stage}</span></button></li>)}</ul>}<p className="mt-3 text-xs text-text-muted">Recommended for {selected ? `Level ${selected.level}` : 'selected patient'}: {recommended.join(' or ') || 'select a patient'}.</p>{heldBed && <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={() => void confirm()} className="min-h-10 rounded-lg bg-primary px-2 text-xs font-semibold text-white">Confirm bed</button><button type="button" disabled={busy} onClick={() => void cancel()} className="min-h-10 rounded-lg border border-border px-2 text-xs">Cancel hold</button></div>}</aside>
      <div className="space-y-4">{wards.length === 0 ? <p className="rounded-lg border border-border bg-surface p-6 text-sm text-text-muted">No beds configured. An Admin can add wards and beds in Bed Setup.</p> : wards.map(ward => { const wardBeds = beds.filter(bed => bed.ward === ward); const rows = [...new Set(wardBeds.map(bed => bed.row_label || '—'))]; return <section key={ward} className="rounded-lg border border-border bg-surface p-4"><h2 className="mb-3 font-semibold">{ward} <span className="text-xs font-normal text-text-muted">{wardBeds.filter(isFree).length} free · {wardBeds.filter(b => b.status === 'occupied').length} occupied</span></h2><div className="space-y-4">{rows.map(row => <div key={row} className="grid grid-cols-[32px_minmax(0,1fr)] items-start gap-2"><span className="pt-2 text-xs font-bold text-text-muted">{row}</span><div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">{wardBeds.filter(bed => (bed.row_label || '—') === row).map(bed => { const free = isFree(bed); const occupant = visits.find(visit => visit.id === bed.visit_id); const isRecommended = selected && recommended.includes(bed.care_level.toLowerCase()); const heldSeconds = bed.held_until ? Math.max(0, Math.ceil((Date.parse(bed.held_until) - now) / 1000)) : 0; return <button key={bed.id} type="button" disabled={busy || (!free && bed.status !== 'occupied')} onClick={() => { if (bed.status === 'occupied' && bed.visit_id) navigate(`/staff/patients/${bed.visit_id}`); else if (free) void hold(bed); }} aria-label={`${bed.label}, ${bed.status}${isRecommended ? ', recommended' : ''}`} title={bed.status === 'occupied' ? `${occupant?.display_name ?? 'Occupied'} · age ${occupant?.age_years ?? '—'} · level ${occupant?.level ?? '—'}` : bed.status === 'held' ? `${bed.held_by_name ?? 'Staff'} · ${heldSeconds}s remaining` : `${bed.ward} · ${bed.care_level} · ${(bed.equipment ?? []).join(', ')}`} className={`min-h-16 w-full rounded-lg border px-2 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${free ? 'border-green-700 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-100' : bed.status === 'held' && heldSeconds > 0 ? 'border-slate-400 bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100' : bed.status === 'occupied' ? 'border-red-700 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100' : 'border-border bg-surface-muted text-text-muted'} ${isRecommended ? 'ring-2 ring-primary' : ''}`}><span className="block truncate">{bed.label}</span><span className="mt-1 block text-xs font-normal">{bed.status === 'held' && heldSeconds > 0 ? `Held ${heldSeconds}s` : free ? 'Free' : bed.status}</span></button>; })}</div></div>)}</div></section>; })}</div></div>
    <p className="text-xs text-text-muted">Hover or focus a bed for details. Double-click an occupied bed to open its patient record. Decision support only. A clinician decides.</p>
  </main>;
};
