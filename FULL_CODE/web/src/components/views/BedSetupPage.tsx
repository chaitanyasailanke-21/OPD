import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

interface BedRow { id: string; ward: string; row_label: string | null; label: string; care_level: string; equipment: string[]; enabled: boolean; status: string; }
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export const BedSetupPage: React.FC = () => {
  const [beds, setBeds] = useState<BedRow[]>([]);
  const [ward, setWard] = useState('');
  const [prefix, setPrefix] = useState('BED');
  const [rowCount, setRowCount] = useState(2);
  const [perRow, setPerRow] = useState(5);
  const [care, setCare] = useState('general');
  const [equipmentText, setEquipmentText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => {
    if (!supabase) { setMessage('Bed setup requires Supabase configuration.'); return; }
    const { data, error } = await supabase.from('beds').select('id,ward,row_label,label,care_level,equipment,enabled,status').order('ward').order('label');
    if (error) { setMessage('Could not load bed setup. Admin access is required.'); return; }
    setBeds((data ?? []) as BedRow[]); setMessage('');
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const preview = useMemo(() => Array.from({ length: Math.max(1, Math.min(26, rowCount)) }, (_, rowIndex) => LETTERS[rowIndex]).flatMap(row => Array.from({ length: Math.max(1, Math.min(40, perRow)) }, (_, index) => `${prefix || 'BED'}-${row}${String(index + 1).padStart(2, '0')}`)), [prefix, rowCount, perRow]);
  const addBeds = async (event: React.FormEvent) => {
    event.preventDefault(); if (!supabase || !ward.trim()) return;
    setBusy(true); setMessage('');
    const rows = Array.from({ length: Math.max(1, Math.min(26, rowCount)) }, (_, rowIndex) => LETTERS[rowIndex]);
    const records = rows.flatMap(row => Array.from({ length: Math.max(1, Math.min(40, perRow)) }, (_, index) => ({
      ward: ward.trim().slice(0, 80), row_label: row, label: `${prefix.trim() || 'BED'}-${row}${String(index + 1).padStart(2, '0')}`,
      care_level: care, equipment: equipmentText.split(',').map(value => value.trim()).filter(Boolean), enabled: true, status: 'free',
    })));
    const { error } = await supabase.from('beds').insert(records);
    if (error) setMessage('Could not add beds. Check for duplicate labels or your Admin role.');
    else { await supabase.from('audit_log').insert({ action: 'bed_block_created', target: ward.trim(), actor_name: 'Admin', details: { count: records.length, care_level: care } }); setMessage(`${records.length} beds added to ${ward.trim()}.`); await refresh(); }
    setBusy(false);
  };
  const toggle = async (bed: BedRow) => {
    if (!supabase) return;
    const enabled = !bed.enabled;
    const { error } = await supabase.from('beds').update({ enabled, ...(enabled && bed.status === 'cleaning' ? { status: 'free' } : {}) }).eq('id', bed.id);
    if (error) { setMessage('Could not update this bed.'); return; }
    await supabase.from('audit_log').insert({ action: 'bed_enabled_changed', target: bed.id, actor_name: 'Admin', details: { enabled: !bed.enabled } });
    await refresh();
  };

  const registerRequestedWards = async () => {
    if (!supabase) return;
    setBusy(true); setMessage('');
    const wards = [
      { ward: 'Emergency Ward', prefix: 'EW', care_level: 'emergency' },
      { ward: 'Ward A', prefix: 'A', care_level: 'general' },
      { ward: 'Ward B', prefix: 'B', care_level: 'general' },
      { ward: 'Ward C', prefix: 'C', care_level: 'general' },
    ];
    const slots = wards.flatMap(({ ward: name, prefix: code, care_level }) => Array.from({ length: 25 }, (_, index) => ({
      ward: name, row_label: String.fromCharCode(65 + Math.floor(index / 5)), label: `${code}-${String(index + 1).padStart(2, '0')}`,
      care_level, equipment: [], enabled: false, status: 'cleaning',
    })));
    const { error } = await supabase.from('beds').upsert(slots, { onConflict: 'ward,label', ignoreDuplicates: true });
    if (error) setMessage('Could not register the requested bed slots. Check the database schema and Admin access.');
    else {
      await supabase.from('audit_log').insert({ action: 'bed_slots_prepared_pending_verification', target: 'Emergency Ward, Ward A, Ward B, Ward C', actor_name: 'Admin', details: { requested_slots: 100, missing_rows_only: true } });
      setMessage('Missing labels were added as disabled slots. Existing rows were preserved; verify each against the physical ward and disable any unverified free row before use.');
      await refresh();
    }
    setBusy(false);
  };

  return <main className="space-y-4"><header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Bed setup</h1><p className="mt-1 text-sm text-text-muted">Admin only · changes are recorded in the audit log.</p></div><div className="flex flex-wrap gap-2"><Link to="/staff/bed-board" className="min-h-10 rounded-lg border border-border px-3 py-2 text-sm">Open bed board</Link><button type="button" onClick={() => void registerRequestedWards()} disabled={busy} className="min-h-10 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Prepare four wards · 100 bed labels</button></div></header>{message && <p role="status" className="rounded-lg border border-border bg-surface p-3 text-sm">{message}</p>}<p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Bed labels are not proof of real capacity. Check the physical ward before enabling any bed; legacy seeded rows may still exist in the database.</p>
    <form onSubmit={addBeds} className="grid gap-4 rounded-lg border border-border bg-surface p-4 lg:grid-cols-2"><section className="space-y-3"><h2 className="font-semibold">Add a ward and bed block</h2><label className="block text-sm">Ward name<input required maxLength={80} value={ward} onChange={e => setWard(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"/></label><div className="grid grid-cols-3 gap-2"><label className="text-sm">Rows<input type="number" min="1" max="26" value={rowCount} onChange={e => setRowCount(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-2"/></label><label className="text-sm">Beds per row<input type="number" min="1" max="40" value={perRow} onChange={e => setPerRow(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-2"/></label><label className="text-sm">Label prefix<input maxLength={20} value={prefix} onChange={e => setPrefix(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-2"/></label></div><label className="block text-sm">Care level<select value={care} onChange={e => setCare(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option value="resuscitation">Resuscitation</option><option value="icu">ICU</option><option value="emergency">Emergency</option><option value="hdu">HDU</option><option value="general">General</option><option value="observation">Observation</option></select></label><label className="block text-sm">Equipment, comma-separated<input value={equipmentText} onChange={e => setEquipmentText(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"/></label><button disabled={busy || !ward.trim()} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : `Add ${preview.length} beds`}</button></section><section><h2 className="font-semibold">Live preview</h2><div className="mt-2 max-h-80 overflow-auto rounded-lg border border-border p-3"><p className="mb-2 text-xs text-text-muted">{ward.trim() || 'New ward'} · {rowCount} rows · {preview.length} beds</p><div className="flex flex-wrap gap-2">{preview.map(label => <span key={label} className="rounded border border-green-700 bg-green-50 px-2 py-2 text-xs dark:bg-green-950/40">{label}</span>)}</div></div></section></form>
    <section className="rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Enable or disable a bed</h2>{beds.length === 0 ? <p className="mt-2 text-sm text-text-muted">No beds configured.</p> : <div className="mt-3 divide-y divide-border">{beds.map(bed => <div key={bed.id} className="flex items-center justify-between gap-3 py-2"><p className="text-sm">{bed.ward} · {bed.label} <span className="text-xs text-text-muted">({bed.care_level}, {bed.status})</span></p><button type="button" onClick={() => void toggle(bed)} disabled={bed.status === 'occupied' || bed.status === 'held'} className="min-h-10 rounded-lg border border-border px-3 text-xs disabled:opacity-50">{bed.enabled ? 'Disable' : 'Enable'}</button></div>)}</div>}</section>
  </main>;
};
