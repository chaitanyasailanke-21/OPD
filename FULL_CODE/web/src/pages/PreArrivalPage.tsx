import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { requireSupabase } from '../lib/supabase';
import { supabaseRpcMessage } from '../services/supabaseRpcMessage';
import { calcEta } from '../services/ambulanceEta';

const EMERGENCY_TYPES = ['Chest pain', 'Breathing difficulty', 'Injury', 'Pregnancy-related', 'Fever', 'Other'];
const numberOrNull = (value: string) => value.trim() ? Number(value) : null;
const HOSPITAL = [Number(import.meta.env.VITE_HOSPITAL_LAT) || 17.4231, Number(import.meta.env.VITE_HOSPITAL_LNG) || 78.5036] as const;
const TRACKING_KEY = (code: string) => `arrival-tracking:${code}`;
const makeToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), value => value.toString(16).padStart(2, '0')).join('');
const sha256 = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), byte => byte.toString(16).padStart(2, '0')).join('');
const transportEmoji: Record<string, string> = { Ambulance: '🚑', Bike: '🏍️', Auto: '🛺', Cab: '🚕', 'Private vehicle': '🚗', Walking: '🚶', Other: '📍' };
const transportSpeed: Record<string, number> = { Ambulance: 30, Bike: 25, Auto: 20, Cab: 25, 'Private vehicle': 25, Walking: 4, Other: 20 };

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
  const [locationConsented, setLocationConsented] = useState(false);
  const [locationStatus, setLocationStatus] = useState('Location is optional. You can enter an address instead.');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const requestLocation = () => {
    if (!navigator.geolocation) { setLocationStatus('Location is unavailable in this browser. Enter an address instead.'); return; }
    setLocationStatus('Waiting for location permission…');
    navigator.geolocation.getCurrentPosition(
      position => { setLocation({ lat: position.coords.latitude, lng: position.coords.longitude }); setLocationConsented(true); setLocationStatus('Location permission granted. The staff map will show your latest position while this page remains open.'); },
      () => { setLocation(null); setLocationConsented(false); setLocationStatus('Location was not shared. You can enter an address instead.'); },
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
      // A high-entropy bearer token authorizes location updates without exposing patient-table reads.
      const trackingToken = locationConsented && location ? makeToken() : null;
      const trackingHash = trackingToken ? await sha256(trackingToken) : null;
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
      if (trackingToken && trackingHash) {
        const { data: enabled, error: trackingError } = await client.rpc('enable_prearrival_tracking', { p_code: code, p_token_hash: trackingHash });
        if (!trackingError && enabled === true) sessionStorage.setItem(TRACKING_KEY(code), trackingToken);
        else setLocationStatus('Arrival sent. Live updates could not be enabled; staff can still see the location captured at submission.');
      }
      navigate(`/arriving/status/${encodeURIComponent(code)}`);
    } catch (submitError) {
      const hint = submitError && typeof submitError === 'object' && 'code' in submitError
        ? supabaseRpcMessage(submitError as { code?: string }, 'create_pre_arrival', 'FULL_CODE/supabase/004_prearrival_live_location.sql')
        : null;
      setError(hint ?? 'Could not send the arrival details. Please try again or call 108 or 112 first.');
    } finally { setSaving(false); }
  };

  return <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
    <header><h1 className="text-2xl font-semibold text-text">I am on my way</h1><p className="mt-2 text-sm font-semibold text-red-700">Life-threatening emergency: call 108 or 112 first.</p><p className="mt-2 text-sm text-text-muted">Share arrival information so staff can prepare. This does not replace emergency services or clinician assessment.</p></header>
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-border bg-surface p-5">
      <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Age<input required type="number" min="0" max="120" value={age} onChange={e => setAge(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Sex<select value={sex} onChange={e => setSex(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option>M</option><option>F</option><option>Other</option></select></label></div>
      <label className="block text-sm">How are you travelling?<select required value={travel} onChange={e => setTravel(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option value="">Choose</option><option>Ambulance</option><option>Bike</option><option>Auto</option><option>Cab</option><option>Private vehicle</option><option>Walking</option><option>Other</option></select></label>
      {travel && <p className="rounded-lg border border-border bg-surface-muted p-3 text-sm" aria-live="polite"><span className="mr-2 text-xl" aria-hidden="true">{transportEmoji[travel]}</span>{location ? `Estimated arrival: ${calcEta(location.lat, location.lng, HOSPITAL[0], HOSPITAL[1], transportSpeed[travel] ?? 20).etaMinutes} min · estimate only` : 'Share your location to calculate an estimated arrival time.'}</p>}
      <fieldset><legend className="mb-2 text-sm font-medium">What is happening?</legend><div className="flex flex-wrap gap-2">{EMERGENCY_TYPES.map(type => <label key={type} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border px-3 text-sm"><input type="checkbox" checked={types.includes(type)} onChange={() => setTypes(current => current.includes(type) ? current.filter(item => item !== type) : [...current, type])}/>{type}</label>)}</div></fieldset>
      <label className="block text-sm">Condition or symptom details<textarea maxLength={500} rows={3} value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
      {/* TODO(CAPTCHA): add a server-verified challenge if abuse exceeds the database throttle. */}
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="arrival-website">Leave this field empty</label>
        <input id="arrival-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={e => setHoneypot(e.target.value)} />
      </div>
      <fieldset><legend className="text-sm font-medium">Optional self-reported vitals (unverified; may only raise urgency)</legend><div className="mt-2 grid grid-cols-3 gap-2">{[['Systolic BP', sbp, setSbp], ['Diastolic BP', dbp, setDbp], ['Heart rate', hr, setHr]].map(([label, value, setter]) => <label key={String(label)} className="text-xs">{String(label)}<input type="number" value={String(value)} onChange={event => (setter as React.Dispatch<React.SetStateAction<string>>)(event.target.value)} className="mt-1 min-h-10 w-full rounded border border-border bg-surface px-2 text-sm" /></label>)}</div></fieldset>
      <label className="block text-sm">Earlier diagnoses or transfer note<textarea maxLength={500} rows={2} value={transferNote} onChange={e => setTransferNote(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
      <section className="rounded-lg border border-border p-3"><p className="text-sm font-medium">Optional live location</p><p className="mt-1 text-xs text-text-muted">If you consent, staff can see your moving location while this status page is open. Stop sharing or close the page at any time.</p><button type="button" onClick={requestLocation} className="mt-2 min-h-10 rounded-lg border border-border px-3 text-sm">Consent and share location</button><p role="status" className="mt-1 text-xs text-text-muted">{locationStatus}</p><label className="mt-3 block text-sm">Manual address if location is denied<input maxLength={500} value={manualAddress} onChange={e => setManualAddress(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label></section>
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
  const [sharing, setSharing] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [locationWatchId, setLocationWatchId] = useState<number | null>(null);
  React.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data, error: rpcError } = await requireSupabase().rpc('get_case_status', { p_code: code });
        if (!active) return;
        const row = Array.isArray(data) ? data[0] : data;
        if (rpcError || !row) { setStatus('error'); setMessage(supabaseRpcMessage(rpcError, 'get_case_status', 'FULL_CODE/supabase/008_staff_workflow_rpcs.sql') ?? 'This case code is not available.'); return; }
        setStatus('ready');
        setMessage(`Status: ${String(row.stage ?? 'received')}${row.provisional_level ? ` · Provisional level ${String(row.provisional_level)}` : ''}`);
      } catch { if (active) { setStatus('error'); setMessage('Status is temporarily unavailable.'); } }
    })();
    return () => { active = false; };
  }, [code]);
  React.useEffect(() => () => { if (locationWatchId !== null) navigator.geolocation?.clearWatch(locationWatchId); }, [locationWatchId]);
  const stopLocationSharing = () => {
    if (locationWatchId !== null) navigator.geolocation?.clearWatch(locationWatchId);
    setLocationWatchId(null); setSharing(false);
    setLocationMessage('Location sharing stopped.');
  };
  const startLocationSharing = () => {
    const token = sessionStorage.getItem(TRACKING_KEY(code));
    if (!token || !navigator.geolocation) { setLocationMessage('Live sharing is unavailable. The initial consented location remains visible to staff.'); return; }
    if (locationWatchId !== null) navigator.geolocation.clearWatch(locationWatchId);
    let lastSent = 0;
    const watchId = navigator.geolocation.watchPosition(position => {
      const now = Date.now();
      if (now - lastSent < 5000) return;
      lastSent = now;
      void Promise.resolve(requireSupabase().rpc('update_prearrival_location', { p_code: code, p_token: token, p_lat: position.coords.latitude, p_lng: position.coords.longitude }))
        .then(({ data, error }) => { if (error || data !== true) setLocationMessage('Live location update stopped; staff can use the last position received.'); else setLocationMessage('Your location is being shared with staff.'); })
        .catch(() => setLocationMessage('Location update failed. Check your connection.'));
    }, () => setLocationMessage('Location permission was denied or lost.'), { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    setLocationWatchId(watchId); setSharing(true); setLocationMessage('Waiting for location…');
  };
  React.useEffect(() => {
    // Consent was collected on the form; continue by default on the status page.
    if (sessionStorage.getItem(TRACKING_KEY(code))) startLocationSharing();
  // Start only when the case URL changes; the user can stop it with the visible control.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  const hasTracking = Boolean(sessionStorage.getItem(TRACKING_KEY(code)));
  return <main className="mx-auto max-w-xl space-y-3 px-4 py-12"><h1 className="text-2xl font-semibold">Arrival status</h1><p className="text-sm text-text-muted" role="status">{status === 'loading' ? 'Checking status…' : message}</p>{hasTracking && <section className="space-y-2 rounded-lg border border-border bg-surface p-4"><h2 className="font-semibold">Live location sharing</h2><p className="text-sm text-text-muted">Staff can see updates while sharing is active. This is location only; the ETA is an estimate.</p><div className="flex gap-2"><button type="button" disabled={sharing} onClick={startLocationSharing} className="min-h-10 rounded-lg bg-primary px-3 text-sm font-semibold text-white disabled:opacity-50">Start sharing</button><button type="button" disabled={!sharing} onClick={stopLocationSharing} className="min-h-10 rounded-lg border border-border px-3 text-sm disabled:opacity-50">Stop sharing</button></div><p className="text-xs text-text-muted" role="status">{locationMessage}</p></section>}<p className="text-sm font-semibold text-red-700">For a life-threatening emergency, call 108 or 112 first.</p><p className="text-sm">Decision support only. A clinician decides.</p></main>;
};
