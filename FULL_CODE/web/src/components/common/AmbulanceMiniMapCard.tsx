import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { supabase } from '../../lib/supabase';
import { calcEta } from '../../services/ambulanceEta';

const HOSPITAL: [number, number] = [
  Number(import.meta.env.VITE_HOSPITAL_LAT) || 17.4231,
  Number(import.meta.env.VITE_HOSPITAL_LNG) || 78.5036,
];

interface Trip { id: string; ambulance_no: string; lat: number | null; lng: number | null; status: string; updated_at: string }

const hospitalIcon = L.divIcon({
  className: '', iconSize: [30, 30], iconAnchor: [15, 15],
  html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="30" height="30" aria-label="Hospital"><circle cx="16" cy="16" r="14" fill="#14532D" stroke="white" stroke-width="2"/><path d="M14 7h4v7h7v4h-7v7h-4v-7H7v-4h7z" fill="white"/></svg>',
});

function ambulanceIcon(eta: number, lost: boolean) {
  const label = lost ? 'Position lost' : `ETA ${eta} min · est.`;
  return L.divIcon({
    className: '', iconSize: [114, 58], iconAnchor: [57, 55],
    html: `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;opacity:${lost ? '.58' : '1'}"><span style="white-space:nowrap;border-radius:999px;background:#fff;color:#1f2937;border:1px solid #14532D;padding:2px 6px;font:600 10px system-ui;box-shadow:0 1px 4px #0003">${label}</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 34" width="48" height="32" aria-hidden="true"><path d="M3 8a4 4 0 0 1 4-4h23a4 4 0 0 1 4 4v20H3z" fill="#fff" stroke="#14532D" stroke-width="2"/><path d="M34 14h8l7 8v6H34z" fill="#e8f1eb" stroke="#14532D" stroke-width="2"/><path d="M9 10h19v15H9z" fill="#14532D"/><path d="M17 12h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#fff"/><path d="M37 17h4l4 5h-8z" fill="#9dc6ad"/><circle cx="13" cy="29" r="4" fill="#26332b" stroke="white" stroke-width="1.5"/><circle cx="41" cy="29" r="4" fill="#26332b" stroke="white" stroke-width="1.5"/><path d="M13 3h12" stroke="#b42318" stroke-width="2.5" stroke-linecap="round"/></svg></div>`,
  });
}

function FitMiniMap({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [24, 24], maxZoom: 13 });
    else map.setView(HOSPITAL, 11);
  }, [map, points]);
  return null;
}

export const AmbulanceMiniMapCard: React.FC = () => {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let alive = true;
    const load = async () => {
      const { data } = await client.from('ambulance_trips').select('id,ambulance_no,lat,lng,status,updated_at').neq('status', 'arrived');
      if (alive) setTrips((data ?? []) as Trip[]);
    };
    void load();
    const channel = client.channel('triage-ambulance-mini-map').on('postgres_changes', { event: '*', schema: 'public', table: 'ambulance_trips' }, () => { void load(); }).subscribe();
    // Refresh the displayed ETA frequently; the driver sends its latest GPS point every five seconds.
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => { alive = false; window.clearInterval(timer); void client.removeChannel(channel); };
  }, []);

  const mapped = useMemo(() => trips.flatMap(trip => {
    if (trip.lat == null || trip.lng == null) return [];
    const { etaMinutes } = calcEta(trip.lat, trip.lng, HOSPITAL[0], HOSPITAL[1]);
    const lost = now - Date.parse(trip.updated_at) > 30_000;
    return [{ trip, etaMinutes, lost }];
  }), [trips, now]);
  const points = useMemo<[number, number][]>(() => [HOSPITAL, ...mapped.map(({ trip }) => [trip.lat as number, trip.lng as number] as [number, number])], [mapped]);

  return <section className="overflow-hidden rounded-lg border border-border bg-surface">
    <div className="flex items-start justify-between gap-3 p-3"><div><h2 className="text-sm font-semibold text-text">Ambulances</h2><p className="text-xs text-text-muted">{mapped.length} active</p></div><a href="/staff/ambulances" className="text-xs font-semibold text-primary underline">Open map</a></div>
    <div className="h-60 border-y border-border">
      <MapContainer center={HOSPITAL} zoom={11} scrollWheelZoom={false} className="h-full w-full" aria-label="Incoming ambulance mini map">
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
        <FitMiniMap points={points}/>
        <Marker position={HOSPITAL} icon={hospitalIcon} title="Hospital"/>
        {mapped.map(({ trip, etaMinutes, lost }) => <Marker key={trip.id} position={[trip.lat as number, trip.lng as number]} icon={ambulanceIcon(etaMinutes, lost)} title={`${trip.ambulance_no}: ${lost ? 'Position lost' : `estimated ${etaMinutes} minute ETA`}`}/>) }
      </MapContainer>
    </div>
    {mapped.length > 0 && <ul className="max-h-24 divide-y divide-border overflow-y-auto">{mapped.map(({ trip, etaMinutes, lost }) => <li key={trip.id} className="flex items-center justify-between px-3 py-2 text-xs"><span className="font-medium text-text">{trip.ambulance_no}</span><span className="text-text-muted">{lost ? 'Position lost' : `Estimated arrival · ${etaMinutes} min`}</span></li>)}</ul>}
    {mapped.length === 0 && <p className="p-3 text-xs text-text-muted">No active ambulance locations to display.</p>}
  </section>;
};
