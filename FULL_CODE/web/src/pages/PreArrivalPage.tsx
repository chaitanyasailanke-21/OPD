import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { requireSupabase } from '../lib/supabase';

const EMERGENCY_TYPES = ['Chest pain', 'Breathing difficulty', 'Injury', 'Pregnancy-related', 'Fever', 'Other'];
const numberOrNull = (value: string) => value.trim() ? Number(value) : null;

export const PreArrivalPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState('Other');
  const [travel, setTravel] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [sbp, setSbp] = useState('');
  const [dbp, setDbp] = useState('');
  const [hr, setHr] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState('Location is optional. You can enter an address instead.');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const requestLocation = () => {
    if (!navigator.geolocation) { setLocationStatus('Location is unavailable in this browser. Enter an address instead.'); return; }
    setLocationStatus('Waiting for location permission…');
    navigator.geolocation.getCurrentPosition(
      position => { setLocation({ lat: position.coords.latitude, lng: position.coords.longitude }); setLocationStatus('Location sharing consent received.'); },
      () => { setLocation(null); setLocationStatus('Location was not shared. You can enter an address instead.'); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 },
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!name.trim() || !age || Number(age) < 0 || Number(age) > 120 || !travel) { setError('Enter a name, age from 0 to 120, and travel mode.'); return; }
    if (honeypot.trim()) { setError('Could not send the arrival details. Please try again or call 108 or 112 first.'); return; }
    setSaving(true);
    try {
      const client = requireSupabase();
      const { data, error: rpcError } = await client.rpc('create_pre_arrival', {
        p_name: name.trim(), p_age: Number(age), p_sex: sex, p_travel_mode: travel,
        p_emergency_types: types, p_description: description.trim() || null,
        p_self_sbp: numberOrNull(sbp), p_self_dbp: numberOrNull(dbp), p_self_hr: numberOrNull(hr),
        p_transfer_note: transferNote.trim(), p_lat: location?.lat ?? null, p_lng: location?.lng ?? null,
        p_manual_address: manualAddress.trim() || null, p_honeypot: honeypot,
      });
      if (rpcError) throw rpcError;
      const result = Array.isArray(data) ? data[0] : data;
      const code = result && typeof result === 'object' && 'case_code' in result ? String(result.case_code) : '';
      if (!code) throw new Error('Case code missing');
      navigate(`/arriving/status/${encodeURIComponent(code)}`);
    } catch {
      setError('Could not send the arrival details. Please try again or call 108 or 112 first.');
    } finally { setSaving(false); }
  };

  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
    <header><h1 className="text-2xl font-semibold text-text">I am on my way</h1><p className="mt-2 text-sm font-semibold text-red-700">Life-threatening emergency: call 108 or 112 first.</p><p className="mt-2 text-sm text-text-muted">Share arrival information so staff can prepare. This does not replace emergency services or clinician assessment.</p></header>
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-surface p-5">
      <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Age<input required type="number" min="0" max="120" value={age} onChange={e => setAge(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Sex<select value={sex} onChange={e => setSex(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option>M</option><option>F</option><option>Other</option></select></label></div>
      <label className="block text-sm">How are you travelling?<select required value={travel} onChange={e => setTravel(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option value="">Choose</option><option>Ambulance</option><option>Private vehicle</option><option>Taxi or rideshare</option><option>Walking</option><option>Other</option></select></label>
      <fieldset><legend className="mb-2 text-sm font-medium">What is happening?</legend><div className="flex flex-wrap gap-2">{EMERGENCY_TYPES.map(type => <label key={type} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm"><input type="checkbox" checked={types.includes(type)} onChange={() => setTypes(current => current.includes(type) ? current.filter(item => item !== type) : [...current, type])}/>{type}</label>)}</div></fieldset>
      <label className="block text-sm">Condition or symptom details<textarea maxLength={500} rows={3} value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
      {/* TODO(CAPTCHA): add a server-verified challenge if abuse exceeds the database throttle. */}
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="arrival-website">Leave this field empty</label>
        <input id="arrival-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={e => setHoneypot(e.target.value)} />
      </div>
      <fieldset><legend className="text-sm font-medium">Optional self-reported vitals (unverified; may only raise urgency)</legend><div className="mt-2 grid grid-cols-3 gap-2">{[['Systolic BP', sbp, setSbp], ['Diastolic BP', dbp, setDbp], ['Heart rate', hr, setHr]].map(([label, value, setter]) => <label key={String(label)} className="text-xs">{String(label)}<input type="number" value={String(value)} onChange={event => (setter as React.Dispatch<React.SetStateAction<string>>)(event.target.value)} className="mt-1 min-h-10 w-full rounded border border-border bg-surface px-2 text-sm" /></label>)}</div></fieldset>
      <label className="block text-sm">Earlier diagnoses or transfer note<textarea maxLength={500} rows={2} value={transferNote} onChange={e => setTransferNote(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
      <section className="rounded-lg border border-border p-3"><p className="text-sm font-medium">Optional live location</p><p className="mt-1 text-xs text-text-muted">Location is used to support arrival coordination. Permission is optional and may be revoked in browser settings.</p><button type="button" onClick={requestLocation} className="mt-2 min-h-10 rounded-lg border border-border px-3 text-sm">Consent and share location</button><p role="status" className="mt-1 text-xs text-text-muted">{locationStatus}</p><label className="mt-3 block text-sm">Manual address if location is denied<input maxLength={500} value={manualAddress} onChange={e => setManualAddress(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label></section>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <p className="text-xs text-text-muted">Decision support only. A clinician decides. Never wait for this form in an emergency.</p>
      <button disabled={saving} type="submit" className="min-h-11 w-full rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Sending…' : 'Send arrival details'}</button>
    </form>
  </main>;
};

export const PreArrivalStatusPage: React.FC = () => {
  const { code = '' } = useParams();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error: rpcError } = await requireSupabase().rpc('get_case_status', { p_code: code });
        if (!active) return;
        const row = Array.isArray(data) ? data[0] : data;
        if (rpcError || !row) { setStatus('error'); setMessage('This case code is not available.'); return; }
        setStatus('ready');
        setMessage(`Status: ${String(row.stage ?? 'received')}${row.provisional_level ? ` · Provisional level ${String(row.provisional_level)}` : ''}`);
      } catch { if (active) { setStatus('error'); setMessage('Status is temporarily unavailable.'); } }
    })();
    return () => { active = false; };
  }, [code]);
  return <main className="mx-auto max-w-xl px-4 py-12"><h1 className="text-2xl font-semibold">Arrival status</h1><p className="mt-3 text-sm text-text-muted" role="status">{status === 'loading' ? 'Checking status…' : message}</p><p className="mt-5 text-sm font-semibold text-red-700">For a life-threatening emergency, call 108 or 112 first.</p><p className="mt-3 text-sm">Decision support only. A clinician decides.</p></main>;
};
