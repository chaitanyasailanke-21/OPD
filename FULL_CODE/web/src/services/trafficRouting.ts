import { supabase } from '../lib/supabase';

export interface TrafficRoute {
  points: [number, number][];
  trafficSegments: { points: [number, number][]; speed: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM' | 'UNKNOWN' }[];
  etaMinutes: number;
  usualMinutes: number;
  distanceKm: number;
  updatedAt: number;
}

export interface RouteSpeedInterval {
  startPolylinePointIndex?: number;
  endPolylinePointIndex?: number;
  speed?: string;
}

interface RouteResponse {
  encodedPolyline: string;
  durationSeconds: number;
  staticDurationSeconds: number;
  distanceMeters: number;
  speedReadingIntervals?: RouteSpeedInterval[];
}
const cache = new Map<string, { expiresAt: number; route: TrafficRoute }>();
const pending = new Map<string, Promise<TrafficRoute | null>>();

export function decodeRoutePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let result = 0, shift = 0, byte: number;
    do { byte = encoded.charCodeAt(index++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0; shift = 0;
    do { byte = encoded.charCodeAt(index++) - 63; result |= (byte & 0x1f) << shift; shift += 5; } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

export function buildTrafficSegments(points: [number, number][], intervals: RouteSpeedInterval[]) {
  // Google indexes traffic intervals over route polyline points; clamp defensively against provider errors.
  return intervals.flatMap(interval => {
    if (points.length < 2) return [];
    const start = Math.max(0, Math.min(points.length - 1, interval.startPolylinePointIndex ?? 0));
    const end = Math.max(start + 1, Math.min(points.length, interval.endPolylinePointIndex ?? points.length - 1));
    const segmentPoints = points.slice(start, Math.min(points.length, end + 1));
    if (segmentPoints.length < 2) return [];
    const speed: TrafficRoute['trafficSegments'][number]['speed'] = ['NORMAL', 'SLOW', 'TRAFFIC_JAM'].includes(interval.speed ?? '')
      ? interval.speed as 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM'
      : 'UNKNOWN';
    return [{ points: segmentPoints, speed }];
  });
}

function cacheKey(origin: [number, number], destination: [number, number]) {
  return [...origin, ...destination].map(value => value.toFixed(3)).join(':');
}

/** Requests a road route using live-traffic ETA; no straight-line fallback is returned. */
export async function getTrafficRoute(origin: [number, number], destination: [number, number]): Promise<TrafficRoute | null> {
  const key = cacheKey(origin, destination);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.route;
  const existing = pending.get(key);
  if (existing) return existing;

  const request = (async () => {
    const { data } = await supabase?.auth.getSession() ?? { data: { session: null } };
    const token = data.session?.access_token;
    if (!token) return null;
    const response = await fetch('/api/route-estimate', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ origin: { lat: origin[0], lng: origin[1] }, destination: { lat: destination[0], lng: destination[1] } }),
    });
    if (!response.ok) return null;
    const result = await response.json() as RouteResponse;
    const points = decodeRoutePolyline(result.encodedPolyline);
    const trafficSegments = buildTrafficSegments(points, result.speedReadingIntervals ?? []);
    const route: TrafficRoute = {
      points,
      trafficSegments,
      etaMinutes: Math.max(1, Math.round(result.durationSeconds / 60)),
      usualMinutes: Math.max(1, Math.round(result.staticDurationSeconds / 60)),
      distanceKm: Math.round(result.distanceMeters / 100) / 10,
      updatedAt: Date.now(),
    };
    cache.set(key, { expiresAt: Date.now() + 45_000, route });
    return route;
  })().catch(() => null).finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
