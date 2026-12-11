/**
 * AmbulanceMapCard — X1 live ambulance card for OverviewPage.
 * Shows Leaflet map with hospital pin + ambulance pins + ETA list.
 * Reads VITE_HOSPITAL_LAT / VITE_HOSPITAL_LNG from env.
 * Never displays coordinates or address in the UI.
 */
import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { ambulanceStore, calcEta, type AmbulanceTrip } from "../../services/ambulanceStore";
import { useNavigate } from "react-router-dom";

// Default hospital position (overridden by env vars)
const HOSP_LAT = parseFloat(import.meta.env.VITE_HOSPITAL_LAT as string ?? "17.4231");
const HOSP_LNG = parseFloat(import.meta.env.VITE_HOSPITAL_LNG as string ?? "78.5036");
const SPEED_KMH = 30;

// Fix Leaflet default icon in Vite
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const hospitalIcon = L.divIcon({
  html: '<div style="background:#1a4d35;color:#fff;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:14px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)">🏥</div>',
  iconSize: [28, 28], iconAnchor: [14, 14], className: "",
});

function ambIcon(status: AmbulanceTrip["status"]) {
  const colors: Record<typeof status, string> = { dispatched: "#1976D2", en_route: "#F57C00", nearby: "#388E3C", arrived: "#2E7D32" };
  const bg = colors[status];
  return L.divIcon({
    html: `<div style="background:${bg};color:#fff;border-radius:50%;width:30px;height:30px;display:flex;align-items:center;justify-content:center;font-size:16px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)">🚑</div>`,
    iconSize: [30, 30], iconAnchor: [15, 15], className: "",
  });
}

function FitBounds({ trips }: { trips: AmbulanceTrip[] }) {
  const map = useMap();
  useEffect(() => {
    const pts: [number, number][] = [[HOSP_LAT, HOSP_LNG], ...trips.map(t => [t.lat, t.lng] as [number, number])];
    if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30] });
  }, [trips.length]); // eslint-disable-line
  return null;
}

export const AmbulanceMapCard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const navigate = useNavigate();
  const [trips, setTrips] = useState<AmbulanceTrip[]>(ambulanceStore.getAll);
  const [demoRunning, setDemoRunning] = useState(false);
  const demoRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isDemoMode = import.meta.env.VITE_DEMO_MODE === "true";

  useEffect(() => { const unsub = ambulanceStore.subscribe(setTrips); return () => { unsub(); }; }, []);

  // Update ETA periodically
  useEffect(() => {
    const id = setInterval(() => {
      ambulanceStore.getAll().forEach(t => {
        if (t.status === "arrived") return;
        const { distanceKm, etaMinutes } = calcEta(t.lat, t.lng, HOSP_LAT, HOSP_LNG, SPEED_KMH);
        const status: AmbulanceTrip["status"] = etaMinutes <= 0 ? "arrived" : etaMinutes <= 3 ? "nearby" : "en_route";
        ambulanceStore.upsert({ ...t, distanceKm, etaMinutes, status, updatedAt: Date.now() });
      });
    }, 5000);
    return () => clearInterval(id);
  }, []);

  function startDemo() {
    // Create 2 simulated ambulances moving toward hospital
    const trip1 = ambulanceStore.createTrip("GH-AMB-01", "CASE-A001", HOSP_LAT + 0.08, HOSP_LNG - 0.09);
    const trip2 = ambulanceStore.createTrip("GH-AMB-02", "Unknown patient", HOSP_LAT - 0.06, HOSP_LNG + 0.07);
    setDemoRunning(true);
    // Move them toward hospital every 3s
    demoRef.current = setInterval(() => {
      [trip1, trip2].forEach(base => {
        const current = ambulanceStore.getAll().find(t => t.id === base.id);
        if (!current || current.status === "arrived") return;
        const newLat = current.lat + (HOSP_LAT - current.lat) * 0.12;
        const newLng = current.lng + (HOSP_LNG - current.lng) * 0.12;
        const { distanceKm, etaMinutes } = calcEta(newLat, newLng, HOSP_LAT, HOSP_LNG, SPEED_KMH);
        const status: AmbulanceTrip["status"] = etaMinutes <= 0 ? "arrived" : etaMinutes <= 3 ? "nearby" : "en_route";
        ambulanceStore.upsert({ ...current, lat: newLat, lng: newLng, distanceKm, etaMinutes, status, updatedAt: Date.now() });
      });
    }, 3000);
  }

  function stopDemo() {
    if (demoRef.current) clearInterval(demoRef.current);
    ambulanceStore.clear();
    setDemoRunning(false);
  }

  const active = trips.filter(t => t.status !== "arrived").sort((a, b) => (a.etaMinutes ?? 999) - (b.etaMinutes ?? 999));
  const STATUS_LABEL: Record<AmbulanceTrip["status"], string> = { dispatched: "Dispatched", en_route: "On the way", nearby: "Nearby", arrived: "Arrived" };
  const STATUS_COLOR: Record<AmbulanceTrip["status"], string> = { dispatched: "#1976D2", en_route: "#F57C00", nearby: "#388E3C", arrived: "#2E7D32" };

  const mapHeight = compact ? 220 : 320;

  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-lg" aria-hidden="true">🚑</span>
          <h2 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Ambulances</h2>
          {active.length > 0 && (
            <span className="w-5 h-5 rounded-full bg-orange-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">{active.length}</span>
          )}
        </div>
        <button onClick={() => navigate("/staff/ambulances")} className="text-xs text-[#1a4d35] dark:text-green-400 hover:underline font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] rounded">
          Full view →
        </button>
      </div>

      {/* Map */}
      <div style={{ height: mapHeight }}>
        <MapContainer center={[HOSP_LAT, HOSP_LNG]} zoom={13} style={{ width: "100%", height: "100%" }} zoomControl={false}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          {/* Hospital pin */}
          <Marker position={[HOSP_LAT, HOSP_LNG]} icon={hospitalIcon}>
            <Popup>Hospital</Popup>
          </Marker>
          {/* Ambulance pins */}
          {trips.map(t => (
            <React.Fragment key={t.id}>
              <Marker position={[t.lat, t.lng]} icon={ambIcon(t.status)} eventHandlers={{ click: () => navigate(`/staff/ambulances?trip=${t.id}`) }}>
                <Popup>{t.ambNumber} · {t.patientRef}<br />{STATUS_LABEL[t.status]}</Popup>
              </Marker>
              {/* Line to hospital for active trips */}
              {t.status !== "arrived" && (
                <Polyline positions={[[t.lat, t.lng], [HOSP_LAT, HOSP_LNG]]} color={STATUS_COLOR[t.status]} weight={2} dashArray="6 4" opacity={0.7} />
              )}
            </React.Fragment>
          ))}
          <FitBounds trips={trips} />
        </MapContainer>
      </div>

      {/* ETA list */}
      <div className="flex-1 overflow-y-auto max-h-40">
        {trips.length === 0 ? (
          <div className="px-4 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
            No ambulances on the way
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-700">
            {trips.map(t => {
              const stale = Date.now() - t.updatedAt > 30000;
              const highlight = (t.etaMinutes ?? 999) <= 3 && t.status !== "arrived";
              return (
                <li key={t.id}>
                  <button
                    onClick={() => navigate(`/staff/ambulances?trip=${t.id}`)}
                    className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1a4d35] ${highlight ? "bg-orange-50 dark:bg-orange-900/20" : ""}`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{t.ambNumber}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t.patientRef}</p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <span className="inline-block text-[10px] font-semibold text-white px-2 py-0.5 rounded-full" style={{ background: STATUS_COLOR[t.status] }}>
                        {STATUS_LABEL[t.status]}
                      </span>
                      {stale ? (
                        <p className="text-[10px] text-red-500">Position lost</p>
                      ) : t.etaMinutes !== undefined ? (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">{t.distanceKm} km · <strong>{t.etaMinutes} min</strong> <span className="font-normal">(estimated)</span></p>
                      ) : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Demo controls */}
      {isDemoMode && (
        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-700">
          {!demoRunning ? (
            <button onClick={startDemo} className="text-xs text-[#1a4d35] dark:text-green-400 font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a4d35] rounded">
              ▶ Start demo ambulance
            </button>
          ) : (
            <button onClick={stopDemo} className="text-xs text-red-600 dark:text-red-400 font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded">
              ■ Stop demo
            </button>
          )}
        </div>
      )}
    </div>
  );
};