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
import { ambulanceStore, calcEta, type AmbulanceTrip, type AmbulanceStatus } from "../services/ambulanceStore";
import { useHospital } from "../context/HospitalContext";

const HOSP_LAT = parseFloat((import.meta.env.VITE_HOSPITAL_LAT as string) ?? "17.4231");
const HOSP_LNG = parseFloat((import.meta.env.VITE_HOSPITAL_LNG as string) ?? "78.5036");
const IS_DEMO  = import.meta.env.VITE_DEMO_MODE === "true";

// Fix Leaflet default icon in Vite
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const hospitalIcon = L.divIcon({
  html: '<div style="background:#1a4d35;color:#fff;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:16px;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,.4)">🏥</div>',
  iconSize: [32, 32], iconAnchor: [16, 16], className: "",
});

function ambIcon(status: AmbulanceStatus) {
  const bg: Record<AmbulanceStatus, string> = { dispatched: "#1976D2", en_route: "#F57C00", nearby: "#388E3C", arrived: "#2E7D32" };
  return L.divIcon({
    html: `<div style="background:${bg[status]};color:#fff;border-radius:50%;width:34px;height:34px;display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,.4)">🚑</div>`,
    iconSize: [34, 34], iconAnchor: [17, 17], className: "",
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
  const [trips, setTrips]       = useState<AmbulanceTrip[]>(ambulanceStore.getAll);
  const [filter, setFilter]     = useState<TabFilter>("active");
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("trip"));
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [ambNumber, setAmbNumber]   = useState("");
  const [patientRef, setPatientRef] = useState("");
  const [driverLink, setDriverLink] = useState<string | null>(null);
  const [copied, setCopied]         = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const demoRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => { const unsub = ambulanceStore.subscribe(setTrips); return () => { unsub(); }; }, []);
  useEffect(() => { document.title = "Ambulances — Government Hospital TriageIQ"; }, []);

  // ETA recalc
  useEffect(() => {
    const id = setInterval(() => {
      ambulanceStore.getAll().forEach((t: AmbulanceTrip) => {
        if (t.status === "arrived") return;
        const { distanceKm, etaMinutes } = calcEta(t.lat, t.lng, HOSP_LAT, HOSP_LNG);
        const status: AmbulanceStatus = etaMinutes <= 0 ? "arrived" : etaMinutes <= 3 ? "nearby" : "en_route";
        ambulanceStore.upsert({ ...t, distanceKm, etaMinutes, status, updatedAt: Date.now() });
      });
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const selected = trips.find(t => t.id === selectedId) ?? null;

  const filtered = trips.filter(t =>
    filter === "all" ? true : filter === "arrived" ? t.status === "arrived" : t.status !== "arrived"
  );

  function createTrip() {
    if (!ambNumber.trim()) return;
    const ref = patientRef.trim() || "Unknown patient";
    // Start near hospital with random offset
    const lat = HOSP_LAT + (Math.random() - 0.5) * 0.15;
    const lng = HOSP_LNG + (Math.random() - 0.5) * 0.15;
    const trip = ambulanceStore.createTrip(ambNumber.trim(), ref, lat, lng);
    // Generate a driver link: /arrive/:tripId — the driver opens this and their browser shares location
    const link = `${window.location.origin}/arrive/${trip.id}`;
    setDriverLink(link);
    // If unknown patient, raise alert
    if (ref === "Unknown patient") {
      notify("Unknown-patient ambulance dispatched", `${ambNumber.trim()} has no patient ID. Register on arrival.`, "warning");
    }
    setSelectedId(trip.id);
    setAmbNumber("");
    setPatientRef("");
  }

  function copyLink() {
    if (!driverLink) return;
    navigator.clipboard.writeText(driverLink).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function markArrived(tripId: string) {
    const t = ambulanceStore.getAll().find((x: AmbulanceTrip) => x.id === tripId);
    if (t) ambulanceStore.upsert({ ...t, status: "arrived", updatedAt: Date.now() });
  }

  function startDemo() {
    const t1 = ambulanceStore.createTrip("GH-AMB-01", "CASE-A001", HOSP_LAT + 0.08, HOSP_LNG - 0.09);
    const t2 = ambulanceStore.createTrip("GH-AMB-02", "Unknown patient", HOSP_LAT - 0.06, HOSP_LNG + 0.07);
    notify("Unknown-patient ambulance dispatched", "GH-AMB-02 has no patient ID. Register on arrival.", "warning");
    setDemoRunning(true);
    demoRef.current = setInterval(() => {
      [t1, t2].forEach(base => {
        const cur = ambulanceStore.getAll().find((x: AmbulanceTrip) => x.id === base.id);
        if (!cur || cur.status === "arrived") return;
        const newLat = cur.lat + (HOSP_LAT - cur.lat) * 0.12;
        const newLng = cur.lng + (HOSP_LNG - cur.lng) * 0.12;
        const { distanceKm, etaMinutes } = calcEta(newLat, newLng, HOSP_LAT, HOSP_LNG);
        const status: AmbulanceStatus = etaMinutes <= 0 ? "arrived" : etaMinutes <= 3 ? "nearby" : "en_route";
        ambulanceStore.upsert({ ...cur, lat: newLat, lng: newLng, distanceKm, etaMinutes, status, updatedAt: Date.now() });
      });
    }, 3000);
  }

  function stopDemo() {
    if (demoRef.current) clearInterval(demoRef.current);
    ambulanceStore.clear();
    setDemoRunning(false);
    setSelectedId(null);
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-text">Ambulances</h1>
          <p className="text-sm text-text-muted">Live tracking · ETA is estimated</p>
        </div>
        <div className="flex items-center gap-2">
          {IS_DEMO && (
            demoRunning
              ? <button onClick={stopDemo} className="px-3 py-2 rounded-lg text-sm bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 font-medium hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">■ Stop demo</button>
              : <button onClick={startDemo} className="px-3 py-2 rounded-lg text-sm bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-medium hover:bg-amber-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">▶ Start demo ambulance</button>
          )}
          <button
            onClick={() => { setShowCreate(v => !v); setDriverLink(null); }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#1a4d35] hover:bg-[#245c41] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35]"
          >
            <Plus className="w-4 h-4" /> Create trip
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
            <button onClick={createTrip} disabled={!ambNumber.trim()} className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#1a4d35] hover:bg-[#245c41] disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35]">
              Create &amp; generate driver link
            </button>
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-lg text-sm text-text-muted hover:text-text transition-colors">Cancel</button>
          </div>
          {driverLink && (
            <div className="bg-surface-muted border border-border rounded-lg p-3 space-y-2">
              <p className="text-xs font-semibold text-text">Driver link — share with the ambulance driver:</p>
              <div className="flex items-center gap-2 flex-wrap">
                <code className="text-xs bg-surface border border-border rounded px-2 py-1 font-mono text-text-muted truncate max-w-xs">{driverLink}</code>
                <button onClick={copyLink} className="inline-flex items-center gap-1 text-xs font-medium text-[#1a4d35] dark:text-green-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] rounded">
                  {copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}
                </button>
              </div>
              <p className="text-xs text-text-muted">The driver opens this link on their phone. Their location is shared in real time (requires browser location permission).</p>
            </div>
          )}
        </div>
      )}

      {/* Main layout: map + list + detail */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4 flex-1 min-h-0">

        {/* Map */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden" style={{ minHeight: 400 }}>
          <MapContainer center={[HOSP_LAT, HOSP_LNG]} zoom={12} style={{ width: "100%", height: "100%" }} zoomControl>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
            <Marker position={[HOSP_LAT, HOSP_LNG]} icon={hospitalIcon}><Popup>Hospital</Popup></Marker>
            {trips.map(t => (
              <React.Fragment key={t.id}>
                <Marker position={[t.lat, t.lng]} icon={ambIcon(t.status)} eventHandlers={{ click: () => setSelectedId(t.id) }}>
                  <Popup>{t.ambNumber} · {t.patientRef}<br />{STATUS_LABEL[t.status]}</Popup>
                </Marker>
                {t.status !== "arrived" && <Polyline positions={[[t.lat, t.lng], [HOSP_LAT, HOSP_LNG]]} color={STATUS_COLOR[t.status]} weight={2} dashArray="6 4" opacity={0.7} />}
              </React.Fragment>
            ))}
            <FitBounds trips={trips} />
          </MapContainer>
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
                          <span className="font-semibold text-white px-1.5 py-0.5 rounded-full text-[10px]" style={{ background: STATUS_COLOR[t.status] }}>{STATUS_LABEL[t.status]}</span>
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        {stale ? <p className="text-[10px] text-red-500 font-medium">Position lost</p>
                          : t.etaMinutes !== undefined ? <p className="text-xs text-text-muted"><strong className="text-text">{t.etaMinutes} min</strong> est.</p>
                          : null}
                        {t.distanceKm !== undefined && <p className="text-[10px] text-text-muted">{t.distanceKm} km</p>}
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
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${done ? "text-white" : "bg-surface-muted text-text-muted border border-border"}`} style={done ? { background: STATUS_COLOR[step] } : {}}>
                          {i + 1}
                        </div>
                        <span className="text-[9px] text-text-muted text-center leading-tight capitalize">{step.replace("_", " ")}</span>
                      </div>
                      {i < STEPS.length - 1 && <div className={`flex-1 h-px ${done ? "bg-[#1a4d35]" : "bg-border"}`} />}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* ETA */}
              {selected.etaMinutes !== undefined && selected.status !== "arrived" && (
                <p className="text-sm text-text">ETA: <strong>{selected.etaMinutes} min</strong> <span className="text-text-muted text-xs">(estimated)</span> · {selected.distanceKm} km</p>
              )}

              {/* Actions */}
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => navigate(`/staff/bed-finder?patient=${encodeURIComponent(selected.patientRef)}`)}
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