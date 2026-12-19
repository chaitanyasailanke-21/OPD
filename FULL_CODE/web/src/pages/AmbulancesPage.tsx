/**
 * AmbulancesPage — X2 full ambulance management page.
 * Route: /staff/ambulances
 * - Large map left, trip list right
 * - Create trip with driver link + QR code
 * - Trip detail panel: status steps, ETA, Prepare Bed, Mark Arrived
 * - Unknown-patient trips raise an alert
 */
import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Plus, Copy, Check, Clock, ChevronRight } from "lucide-react";
import { getTrafficRoute, type TrafficRoute } from "../services/trafficRouting";
import { useHospital } from "../context/HospitalContext";
import { localApi } from "../lib/localApi";
import { createDriverTrip } from "../services/driverTripService";
import { ArrivingPanel } from "../components/views/ArrivingPanel";

const HOSP_LAT = parseFloat((import.meta.env.VITE_HOSPITAL_LAT as string) ?? "17.4231");
const HOSP_LNG = parseFloat((import.meta.env.VITE_HOSPITAL_LNG as string) ?? "78.5036");
type AmbulanceStatus = 'dispatched' | 'en_route' | 'nearby' | 'arrived';
interface AmbulanceTrip {
  id: string; ambNumber: string; status: AmbulanceStatus; patientRef: string;
  lat: number; lng: number; updatedAt: number; createdAt: number;
  etaMinutes?: number; distanceKm?: number;
}

// Fix Leaflet default icon in Vite
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const hospitalIcon = L.divIcon({
  html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="#14532D" stroke="#fff" stroke-width="2"/><path d="M16 9h4v7h7v4h-7v7h-4v-7H9v-4h7z" fill="#fff"/></svg>',
  iconSize: [32, 32], iconAnchor: [16, 16], className: "",
});

function ambIcon(status: AmbulanceStatus, etaMinutes?: number) {
  const bg: Record<AmbulanceStatus, string> = { dispatched: "#14532D", en_route: "#14532D", nearby: "#14532D", arrived: "#14532D" };
  const eta = status === 'arrived' ? 'Arrived' : etaMinutes === undefined ? 'Traffic route unavailable' : `ETA ${etaMinutes} min · traffic est.`;
  return L.divIcon({
    html: `<div style="display:flex;flex-direction:column;align-items:center;gap:2px"><span style="white-space:nowrap;border-radius:999px;background:#fff;color:#202720;border:1px solid #14532D;padding:2px 6px;font:600 10px system-ui;box-shadow:0 1px 4px #0003">${eta}</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 34" width="46" height="31" aria-hidden="true"><path d="M3 8a4 4 0 0 1 4-4h23a4 4 0 0 1 4 4v20H3z" fill="#fff" stroke="${bg[status]}" stroke-width="2"/><path d="M34 14h8l7 8v6H34z" fill="#e8f1eb" stroke="${bg[status]}" stroke-width="2"/><path d="M9 10h19v15H9z" fill="${bg[status]}"/><path d="M17 12h4v4h4v4h-4v4h-4v-4h-4v-4h4z" fill="#fff"/><path d="M37 17h4l4 5h-8z" fill="#9dc6ad"/><circle cx="13" cy="29" r="4" fill="#26332b" stroke="white" stroke-width="1.5"/><circle cx="41" cy="29" r="4" fill="#26332b" stroke="white" stroke-width="1.5"/><path d="M13 3h12" stroke="#b42318" stroke-width="2.5" stroke-linecap="round"/></svg></div>`,
    iconSize: [110, 55], iconAnchor: [55, 52], className: "",
  });
}

function FitBounds({ trips }: { trips: AmbulanceTrip[] }) {
  const map = useMap();
  useEffect(() => {
    const pts: [number, number][] = [[HOSP_LAT, HOSP_LNG], ...trips.map(t => [t.lat, t.lng] as [number, number])];
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40] });
  }, [trips.length]); // eslint-disable-line
  return null;
}

const STATUS_LABEL: Record<AmbulanceStatus, string> = { dispatched: "Dispatched", en_route: "On the way", nearby: "Nearby (< 3 min)", arrived: "Arrived" };
const STATUS_COLOR: Record<AmbulanceStatus, string> = { dispatched: "#1976D2", en_route: "#F57C00", nearby: "#388E3C", arrived: "#2E7D32" };
const STEPS: AmbulanceStatus[] = ["dispatched", "en_route", "nearby", "arrived"];

type TabFilter = "active" | "arrived" | "all";

export const AmbulancesPage: React.FC = () => {
  const navigate = useNavigate();
  const { notify } = useHospital();
  const [searchParams] = useSearchParams();
  const [trips, setTrips]       = useState<AmbulanceTrip[]>([]);
  const [routes, setRoutes] = useState<Record<string, TrafficRoute | null>>({});
  const routeRequestedAt = useRef(new Map<string, number>());
  const [filter, setFilter]     = useState<TabFilter>("active");
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("trip"));
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [ambNumber, setAmbNumber]   = useState("");
  const [patientRef, setPatientRef] = useState("");
  const [driverLink, setDriverLink] = useState<string | null>(null);
  const [copied, setCopied]         = useState(false);
  const [copyError, setCopyError] = useState('');
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => { document.title = "Ambulances — Chandrapuri District Hospital"; }, []);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey || event.altKey) && event.key.toLowerCase() === 't') {
        event.preventDefault();
        setShowCreate(true);
        window.setTimeout(() => document.getElementById('amb-num')?.focus(), 0);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!localApi) return;
    const client = localApi;
    let active = true;
    const reload = async () => {
      const { data, error } = await client.from('ambulance_trips').select('id,ambulance_no,patient_ref,status,lat,lng,updated_at,created_at');
      if (!active || error || !data) return;
      setTrips(data.flatMap((row: Record<string, any>) => {
        if (row.lat == null || row.lng == null) return [];
        const status: AmbulanceStatus = row.status === 'arrived' ? 'arrived' : row.status === 'requested' || row.status === 'accepted' ? 'dispatched' : row.status === 'nearby' ? 'nearby' : 'en_route';
        return [{ id: row.id, ambNumber: row.ambulance_no, patientRef: row.patient_ref, status,
          lat: row.lat, lng: row.lng, updatedAt: new Date(row.updated_at).getTime(), createdAt: new Date(row.created_at).getTime() }];
      }));
    };
    void reload();
    const channel = client.channel('ambulance-trips-live').on('postgres_changes', { event: '*', schema: 'public', table: 'ambulance_trips' }, () => { void reload(); }).subscribe();
    return () => { active = false; void client.removeChannel(channel); };
  }, []);

  // Refresh road geometry and traffic-aware ETA at a bounded cadence to avoid fake straight-line estimates.
  useEffect(() => {
    let alive = true;
    const refreshRoutes = async () => {
      const eligible = trips.filter(trip => trip.status !== 'arrived' && Date.now() - (routeRequestedAt.current.get(trip.id) ?? 0) >= 45_000);
      const results = await Promise.all(eligible.map(async trip => {
        routeRequestedAt.current.set(trip.id, Date.now());
        return [trip.id, await getTrafficRoute([trip.lat, trip.lng], [HOSP_LAT, HOSP_LNG])] as const;
      }));
      if (!alive) return;
      if (results.length === 0) return;
      setRoutes(previous => ({ ...previous, ...Object.fromEntries(results) }));
      setTrips(previous => previous.map(trip => {
        const result = results.find(([id]) => id === trip.id);
        if (!result) return trip;
        const route = result[1];
        if (!route) return { ...trip, etaMinutes: undefined, distanceKm: undefined };
        return { ...trip, etaMinutes: route.etaMinutes, distanceKm: route.distanceKm };
      }));
    };
    void refreshRoutes();
    const id = window.setInterval(() => void refreshRoutes(), 60_000);
    return () => { alive = false; window.clearInterval(id); };
  // This key changes only when a driver sends a new coordinate, not when the displayed ETA is refreshed.
  }, [trips.map(trip => `${trip.id}:${trip.lat.toFixed(4)}:${trip.lng.toFixed(4)}:${trip.updatedAt}`).join('|')]);

  const selected = trips.find(t => t.id === selectedId) ?? null;

  const filtered = trips.filter(t =>
    filter === "all" ? true : filter === "arrived" ? t.status === "arrived" : t.status !== "arrived"
  );

  async function createTrip() {
    if (!ambNumber.trim()) return;
    const ref = patientRef.trim() || "Unknown patient";
    setCreating(true);
    setCreateError("");
    try {
      const trip = await createDriverTrip(ambNumber.trim(), ref);
      setDriverLink(new URL(`/driver/${trip.token}`, window.location.origin).href);
      setCopyError('');
      setSelectedId(trip.id);
      if (ref === "Unknown patient") notify("Unknown-patient ambulance dispatched", `${ambNumber.trim()} has no patient ID. Register on arrival.`, "warning");
      setAmbNumber("");
      setPatientRef("");
    } catch {
      setCreateError("Could not create the trip. Check your staff session and local database.");
    } finally { setCreating(false); }
  }

  async function copyLink() {
    if (!driverLink) return;
    try {
      await navigator.clipboard.writeText(driverLink);
      setCopied(true);
      setCopyError('');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError('Copy was blocked. Select and copy the link above.');
    }
  }

  async function markArrived(tripId: string) {
    if (!localApi) return;
    const { error } = await localApi.from('ambulance_trips').update({ status: 'arrived', updated_at: new Date().toISOString() }).eq('id', tripId);
    if (error) setCreateError('Could not update the trip. Check your staff session and local database.');
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text">Ambulances</h1>
          <p className="text-sm text-text-muted">Live locations · road route and traffic-aware ETA are estimates</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setShowCreate(v => !v); setDriverLink(null); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#1a4d35] hover:bg-[#245c41] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35]"
          >
            <Plus className="w-4 h-4" /> Create trip <span className="text-xs font-normal opacity-85">(Ctrl+T)</span>
          </button>
        </div>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
          <h2 className="font-semibold text-text text-sm">New ambulance trip</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1" htmlFor="amb-num">Ambulance number *</label>
              <input id="amb-num" type="text" value={ambNumber} onChange={e => setAmbNumber(e.target.value)}
                placeholder="e.g. GH-AMB-03" className="w-full min-h-[44px] border border-border rounded-lg px-3 text-sm bg-surface text-text focus:outline-none focus:ring-2 focus:ring-[#1a4d35]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1" htmlFor="pt-ref">Patient reference (optional)</label>
              <input id="pt-ref" type="text" value={patientRef} onChange={e => setPatientRef(e.target.value)}
                placeholder="Leave blank for unknown patient" className="w-full min-h-[44px] border border-border rounded-lg px-3 text-sm bg-surface text-text focus:outline-none focus:ring-2 focus:ring-[#1a4d35]" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => void createTrip()} disabled={!ambNumber.trim() || creating} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#1a4d35] hover:bg-[#245c41] disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35]">
              {creating ? 'Creating…' : 'Create & generate driver link'}
            </button>
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg text-sm text-text-muted hover:text-text transition-colors">Cancel</button>
          </div>
          {createError && <p role="alert" className="text-sm text-red-700">{createError}</p>}
          {driverLink && (
            <div className="bg-surface-muted border border-border rounded-lg p-3 space-y-2">
              <p className="text-xs font-semibold text-text">Driver link — share with the ambulance driver:</p>
              <div className="flex items-center gap-2 flex-wrap">
                <a href={driverLink} target="_blank" rel="noreferrer" className="text-xs bg-surface border border-border rounded px-2 py-1 font-mono text-primary underline underline-offset-2 break-all max-w-full">{driverLink}</a>
                <button onClick={copyLink} className="inline-flex items-center gap-1 text-xs font-medium text-[#1a4d35] dark:text-green-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] rounded">
                  {copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
                </button>
              </div>
              {copyError && <p role="alert" className="text-xs text-red-700">{copyError}</p>}
              {['localhost', '127.0.0.1'].includes(window.location.hostname) && <p className="text-xs text-amber-700">A future deployment with secure phone access can enable real-time ambulance location and ETA estimates, helping staff prepare an appropriate bed or appointment before arrival.</p>}
              <p className="text-xs text-text-muted">The driver opens this link on their phone. Their location is shared in real time (requires browser location permission).</p>
            </div>
          )}
        </div>
      )}

      <ArrivingPanel compact />

      {/* Main layout: map + list + detail */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 flex-1 min-h-0">

        {/* Map */}
        <div className="relative z-0 isolate bg-surface border border-border rounded-xl overflow-hidden" style={{ minHeight: 400 }}>
          <MapContainer center={[HOSP_LAT, HOSP_LNG]} zoom={12} style={{ width: "100%", height: "100%" }} className="relative z-0 isolate" zoomControl>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
            <Marker position={[HOSP_LAT, HOSP_LNG]} icon={hospitalIcon}><Popup>Hospital</Popup></Marker>
            {trips.map(t => (
              <React.Fragment key={t.id}>
                <Marker position={[t.lat, t.lng]} icon={ambIcon(t.status, routes[t.id]?.etaMinutes)} eventHandlers={{ click: () => setSelectedId(t.id) }}>
                  <Popup>{t.ambNumber} · {t.patientRef}<br />{STATUS_LABEL[t.status]}<br />{routes[t.id] ? `Traffic-aware ETA: ${routes[t.id]?.etaMinutes} min` : 'Traffic route unavailable'}</Popup>
                </Marker>
                {t.status !== "arrived" && routes[t.id] && (routes[t.id]!.trafficSegments.length
                  ? routes[t.id]!.trafficSegments.map((segment, index) => <Polyline key={`${t.id}-traffic-${index}`} positions={segment.points} color={segment.speed === 'TRAFFIC_JAM' ? '#b91c1c' : segment.speed === 'SLOW' ? '#d97706' : segment.speed === 'NORMAL' ? '#15803d' : '#475569'} weight={4} opacity={0.9} />)
                  : <Polyline positions={routes[t.id]!.points} color="#475569" weight={4} opacity={0.85} />)}
              </React.Fragment>
            ))}
            <FitBounds trips={trips} />
          </MapContainer>
          <p className="border-t border-border px-3 py-2 text-[11px] text-text-muted">Route colors: green normal · amber slow · red traffic jam. Traffic categories depend on provider coverage.</p>
        </div>

        {/* Right panel: list + detail */}
        <div className="flex flex-col gap-3 overflow-y-auto">

          {/* Filter tabs */}
          <div className="flex border border-border rounded-lg overflow-hidden text-xs font-semibold">
            {(["active","arrived","all"] as TabFilter[]).map(f => (
              <button key={f} onClick={() => setFilter(f)} className={`flex-1 py-2 capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1a4d35] ${filter === f ? "bg-[#1a4d35] text-white" : "bg-surface text-text-muted hover:text-text"}`}>
                {f}
              </button>
            ))}
          </div>

          {/* Trip list */}
          {filtered.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-6 text-center text-sm text-text-muted">No trips</div>
          ) : (
            <ul className="space-y-2">
              {filtered.map(t => {
                const stale = Date.now() - t.updatedAt > 30000;
                const hl = (t.etaMinutes ?? 999) <= 3 && t.status !== "arrived";
                return (
                  <li key={t.id}>
                    <button onClick={() => setSelectedId(selectedId === t.id ? null : t.id)}
                      className={`w-full text-left bg-surface border rounded-xl px-4 py-3 flex items-start justify-between gap-2 hover:border-[#1a4d35]/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] ${selectedId === t.id ? "border-[#1a4d35] ring-1 ring-[#1a4d35]" : "border-border"} ${hl ? "bg-orange-50 dark:bg-orange-900/10" : ""}`}>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-text truncate">{t.ambNumber}</p>
                        <p className="text-xs text-text-muted truncate">{t.patientRef}</p>
                        <p className="text-xs mt-1">
                          <span className="font-semibold text-white px-1.5 py-0.5 rounded-full text-xs" style={{ background: STATUS_COLOR[t.status] }}>{STATUS_LABEL[t.status]}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        {stale ? <p className="text-xs text-red-500 font-medium">Position lost</p>
                          : t.etaMinutes !== undefined ? <p className="text-xs text-text-muted"><strong className="text-text">{t.etaMinutes} min</strong> traffic est.</p>
                          : <p className="text-xs text-amber-700">Traffic route unavailable</p>}
                        {t.distanceKm !== undefined && <p className="text-xs text-text-muted">{t.distanceKm} km</p>}
                        <Clock className="w-3 h-3 text-text-muted ml-auto" aria-hidden="true" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Trip detail panel */}
          {selected && (
            <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
              <h2 className="font-bold text-text text-sm">{selected.ambNumber}</h2>
              <p className="text-xs text-text-muted">Patient: {selected.patientRef}</p>

              {/* Status steps */}
              <div className="flex items-center gap-1">
                {STEPS.map((step, i) => {
                  const done = STEPS.indexOf(selected.status) >= i;
                  return (
                    <React.Fragment key={step}>
                      <div className="flex flex-col items-center gap-1 flex-1">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${done ? "text-white" : "bg-surface-muted text-text-muted border border-border"}`} style={done ? { background: STATUS_COLOR[step] } : {}}>
                          {i + 1}
                        </div>
                        <span className="text-xs text-text-muted text-center leading-tight capitalize">{step.replace("_", " ")}</span>
                      </div>
                      {i < STEPS.length - 1 && <div className={`flex-1 h-px ${done ? "bg-[#1a4d35]" : "bg-border"}`} />}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* ETA */}
              {selected.status !== "arrived" && (routes[selected.id]
                ? <p className="text-sm text-text">Traffic-aware ETA: <strong>{routes[selected.id]?.etaMinutes} min</strong> <span className="text-text-muted text-xs">(estimated; updated {new Date(routes[selected.id]!.updatedAt).toLocaleTimeString()})</span> · {routes[selected.id]?.distanceKm} km</p>
                : <p className="text-sm text-amber-700">Traffic route unavailable. Configure the server-side Google Maps Routes key to show a road route and ETA.</p>)}

              {/* Actions */}
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => navigate('/staff/bed-board')}
                  className="w-full min-h-[44px] rounded-lg text-sm font-semibold text-white bg-[#1a4d35] hover:bg-[#245c41] transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35]"
                >
                  Prepare bed <ChevronRight className="w-4 h-4" />
                </button>
                {selected.status !== "arrived" && (
                  <button
                    onClick={() => markArrived(selected.id)}
                    className="w-full min-h-[44px] rounded-lg text-sm font-semibold border border-[#1a4d35] text-[#1a4d35] dark:text-green-400 dark:border-green-500 hover:bg-[#1a4d35]/5 transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35]"
                  >
                    Mark arrived ✓
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
