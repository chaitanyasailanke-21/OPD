import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { supabase } from '../../lib/supabase';
import { calcEta } from '../../services/ambulanceEta';
import { supabaseRpcMessage } from '../../services/supabaseRpcMessage';

interface ArrivalRow {
  id: string; case_code: string; created_at: string; name: string; age: number | null;
  sex: string | null; travel_mode: string | null; emergency_types: string[]; description: string | null;
  self_sbp: number | null; self_dbp: number | null; self_hr: number | null; provisional_level: string | null;
  lat: number | null; lng: number | null; location_updated_at: string | null;
}

const HOSPITAL: [number, number] = [Number(import.meta.env.VITE_HOSPITAL_LAT) || 17.4231, Number(import.meta.env.VITE_HOSPITAL_LNG) || 78.5036];
const transportEmoji: Record<string, string> = { Ambulance: '🚑', Bike: '🏍️', Auto: '🛺', Cab: '🚕', 'Private vehicle': '🚗', Walking: '🚶' };
const transportSpeed: Record<string, number> = { Ambulance: 30, Bike: 25, Auto: 20, Cab: 25, 'Private vehicle': 25, Walking: 4 };
function arrivalIcon(mode: string | null, eta: number, live: boolean) {
  const vehicle = transportEmoji[mode ?? ''] ?? '📍';
  const position = live ? `${eta} min · est.` : 'Position lost';
  return L.divIcon({ className: '', iconSize: [116, 58], iconAnchor: [58, 54], html: `<div style="display:flex;flex-direction:column;align-items:center;gap:1px;opacity:${live ? '1' : '.58'}"><span style="white-space:nowrap;border-radius:999px;background:#fff;color:#202720;border:1px solid #14532D;padding:2px 6px;font:600 10px system-ui">${position}</span><span style="font-size:28px;line-height:30px" aria-hidden="true">${vehicle}</span></div>` });
}
const hospitalIcon = L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="30" height="30" aria-label="Hospital"><circle cx="16" cy="16" r="14" fill="#14532D" stroke="white" stroke-width="2"/><path d="M14 7h4v7h7v4h-7v7h-4v-7H7v-4h7z" fill="white"/></svg>' });

function FitArrivals({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    let frame = 0;
    const fit = () => { map.invalidateSize({ pan: false }); if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [20, 20], maxZoom: 13 }); else map.setView(HOSPITAL, 11); };
    frame = window.requestAnimationFrame(fit);
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(map.getContainer());
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); };
  }, [map, points]);
  return null;
}

export const ArrivingPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [rows, setRows] = useState<ArrivalRow[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const reload = useCallback(async () => {
    if (!supabase) { setMessage('Arrival updates are unavailable until Supabase is configured.'); return; }
    const { data, error } = await supabase.from('pre_arrival').select('id,case_code,created_at,name,age,sex,travel_mode,emergency_types,description,self_sbp,self_dbp,self_hr,provisional_level,lat,lng,location_updated_at').eq('arrived', false).order('created_at', { ascending: true });
    if (error) { setMessage('Could not load pre-arrival cases.'); return; }
    setRows((data ?? []) as ArrivalRow[]);
    setMessage('');
  }, []);
  useEffect(() => {
    void reload();
    if (!supabase) return;
    const client = supabase;
    const channel = client.channel('pre-arrival-live').on('postgres_changes', { event: '*', schema: 'public', table: 'pre_arrival' }, () => { void reload(); }).subscribe();
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => { window.clearInterval(timer); void client.removeChannel(channel); };
  }, [reload]);

  const markArrived = async (row: ArrivalRow) => {
    if (!supabase) return;
    setBusy(row.id);
    const { data, error } = await supabase.rpc('arrive_prearrival', { p_case: row.id });
    setBusy(null);
    if (error) { setMessage(supabaseRpcMessage(error, 'arrive_prearrival', 'FULL_CODE/supabase/007_arrive_prearrival.sql') ?? 'Could not convert this case to a visit. Refresh and verify staff access.'); return; }
    setMessage(`Case ${row.case_code} registered as a visit. Re-measure vitals before triage.`);
    setRows(current => current.filter(item => item.id !== row.id));
    void data;
  };

  const locatedRows = useMemo(() => rows.filter(row => row.lat !== null && row.lng !== null), [rows]);
  const mapPoints = useMemo<[number, number][]>(() => [HOSPITAL, ...locatedRows.map(row => [row.lat as number, row.lng as number] as [number, number])], [locatedRows]);

  return <section className={`relative z-0 isolate rounded-lg border border-border bg-surface ${compact ? 'p-3' : 'p-4'}`}>
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold text-text">Arriving</h2><span className="rounded-full bg-surface-muted px-2 py-1 text-xs">{rows.length}</span></div>
    <p className="mt-1 text-xs text-text-muted">Self-reported and unverified · re-measure on arrival.</p>
    {message && <p role="status" className="mt-2 text-xs text-text-muted">{message}</p>}
    {locatedRows.length > 0 && <div className="relative z-0 isolate mt-3 overflow-hidden rounded-lg border border-border"><div className="h-48"><MapContainer center={HOSPITAL} zoom={11} scrollWheelZoom={false} className="relative z-0 isolate h-full w-full" aria-label="Live map of consented incoming patient locations"><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap"/><FitArrivals points={mapPoints}/><Marker position={HOSPITAL} icon={hospitalIcon} title="Hospital"/>{locatedRows.map(row => { const eta = calcEta(row.lat as number, row.lng as number, HOSPITAL[0], HOSPITAL[1], transportSpeed[row.travel_mode ?? ''] ?? 20); const lastFix = Date.parse(row.location_updated_at ?? row.created_at); const live = now - lastFix <= 30_000; return <Marker key={row.id} position={[row.lat as number, row.lng as number]} icon={arrivalIcon(row.travel_mode, eta.etaMinutes, live)} title={live ? 'Recent consented location' : 'Position lost'}><Popup>{row.name} · {row.case_code}<br/>{transportEmoji[row.travel_mode ?? ''] ?? '📍'} {row.travel_mode ?? 'Travel mode unknown'}<br/>{live ? `Estimated arrival: ${eta.etaMinutes} min` : 'Position lost · showing last location'}</Popup></Marker>; })}</MapContainer></div><p className="border-t border-border p-2 text-xs text-text-muted">Consent-based location · ETA is an estimate · {locatedRows.length} location{locatedRows.length === 1 ? '' : 's'}</p></div>}
    {rows.length === 0 ? <p className="mt-3 text-sm text-text-muted">No one is arriving right now.</p> : <ul className={`mt-2 space-y-2 overflow-y-auto ${compact ? 'max-h-44' : 'max-h-[28rem]'}`}>
      {rows.map(row => <li key={row.id} className={`rounded-lg border border-border ${compact ? 'p-2' : 'p-3'}`}>
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.name} · {row.age ?? 'Age unknown'}</p><p className="text-xs text-text-muted">{row.emergency_types.join(', ') || row.description || 'Details not provided'}</p><p className="text-xs text-text-muted">{transportEmoji[row.travel_mode ?? ''] ?? '📍'} {row.travel_mode || 'Travel mode unknown'} · Case {row.case_code}</p>{row.lat !== null && row.lng !== null && <p className="text-xs font-medium text-primary">{now - Date.parse(row.location_updated_at ?? row.created_at) > 30_000 ? 'Position lost · last known location shown' : `${calcEta(row.lat, row.lng, HOSPITAL[0], HOSPITAL[1], transportSpeed[row.travel_mode ?? ''] ?? 20).etaMinutes} min estimated · live location`}</p>}{row.lat === null && <p className="text-xs text-text-muted">Location not shared</p>}</div>
        <button type="button" disabled={busy === row.id} onClick={() => void markArrived(row)} className="min-h-10 shrink-0 rounded-lg bg-primary px-2 text-xs font-semibold text-white disabled:opacity-50">{busy === row.id ? 'Saving…' : 'Arrived'}</button></div>
      </li>)}
    </ul>}
  </section>;
};
