/**
 * ambulanceStore.ts — X1/X2 in-memory ambulance trip store.
 * In production this would subscribe to Firestore. For now it uses a
 * simple event-emitter pattern so the map card and the page stay in sync.
 */
export type AmbulanceStatus = 'dispatched' | 'en_route' | 'nearby' | 'arrived';

export interface AmbulanceTrip {
  id: string;
  ambNumber: string;             // e.g. "GH-AMB-01"
  status: AmbulanceStatus;
  patientRef: string;            // "Unknown patient" or case-id
  lat: number;
  lng: number;
  updatedAt: number;             // ms since epoch
  createdAt: number;
  etaMinutes?: number;
  distanceKm?: number;
}

type Listener = (trips: AmbulanceTrip[]) => void;

class AmbulanceStore {
  private trips: AmbulanceTrip[] = [];
  private listeners = new Set<Listener>();

  subscribe(fn: Listener) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private notify() { this.listeners.forEach(fn => fn([...this.trips])); }

  getAll() { return [...this.trips]; }

  upsert(trip: AmbulanceTrip) {
    const idx = this.trips.findIndex(t => t.id === trip.id);
    if (idx >= 0) this.trips[idx] = trip; else this.trips.push(trip);
    this.notify();
  }

  remove(id: string) {
    this.trips = this.trips.filter(t => t.id !== id);
    this.notify();
  }

  clear() { this.trips = []; this.notify(); }

  createTrip(ambNumber: string, patientRef = 'Unknown patient', startLat: number, startLng: number): AmbulanceTrip {
    const trip: AmbulanceTrip = {
      id: `trip-${Date.now()}`,
      ambNumber,
      status: 'dispatched',
      patientRef,
      lat: startLat,
      lng: startLng,
      updatedAt: Date.now(),
      createdAt: Date.now(),
    };
    this.upsert(trip);
    return trip;
  }
}

export const ambulanceStore = new AmbulanceStore();

/** Recalculate ETA and distance given hospital coordinates and avg speed (km/h). */
export function calcEta(lat: number, lng: number, hospLat: number, hospLng: number, speedKmh = 30): { distanceKm: number; etaMinutes: number } {
  const R = 6371;
  const dLat = ((hospLat - lat) * Math.PI) / 180;
  const dLng = ((hospLng - lng) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((hospLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const etaMinutes = Math.round((distanceKm / speedKmh) * 60);
  return { distanceKm: Math.round(distanceKm * 10) / 10, etaMinutes };
}