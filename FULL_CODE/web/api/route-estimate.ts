import { createClient } from '@supabase/supabase-js';

interface ApiRequest { method?: string; headers: Record<string, string | string[] | undefined>; body?: unknown }
interface ApiResponse { status(code: number): ApiResponse; json(body: unknown): void; setHeader(name: string, value: string): void }
interface Point { lat?: unknown; lng?: unknown }
function env(name: string): string {
  const processLike = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return processLike?.env?.[name] ?? '';
}
function header(headers: ApiRequest['headers'], name: string): string {
  const value = headers[name] ?? headers[name.toLowerCase()];
  return (Array.isArray(value) ? value[0] : value) ?? '';
}
function validPoint(point: Point): point is { lat: number; lng: number } {
  return typeof point.lat === 'number' && Number.isFinite(point.lat) && point.lat >= -90 && point.lat <= 90
    && typeof point.lng === 'number' && Number.isFinite(point.lng) && point.lng >= -180 && point.lng <= 180;
}
function seconds(value: unknown): number {
  const match = typeof value === 'string' ? value.match(/^(\d+(?:\.\d+)?)s$/) : null;
  return match ? Number(match[1]) : 0;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const url = env('VITE_SUPABASE_URL');
  const anonKey = env('VITE_SUPABASE_ANON_KEY');
  const apiKey = env('GOOGLE_MAPS_API_KEY');
  const authorization = header(req.headers ?? {}, 'authorization');
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1] ?? '';
  if (!url || !anonKey || !token) return res.status(401).json({ error: 'Staff session required' });
  try {
    const auth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error } = await auth.auth.getUser(token);
    const role = String(user?.app_metadata?.role ?? '').toLowerCase();
    if (error || !user || !['nurse', 'admin'].includes(role)) return res.status(403).json({ error: 'Staff access required' });
    if (!apiKey) return res.status(503).json({ error: 'Traffic routing provider is not configured' });
    const body = req.body as { origin?: Point; destination?: Point } | null;
    if (!body?.origin || !body.destination || !validPoint(body.origin) || !validPoint(body.destination)) {
      return res.status(400).json({ error: 'Valid origin and destination coordinates are required' });
    }
    const routeResponse = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals' },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: body.origin.lat, longitude: body.origin.lng } } },
        destination: { location: { latLng: { latitude: body.destination.lat, longitude: body.destination.lng } } },
        travelMode: 'DRIVE', routingPreference: 'TRAFFIC_AWARE_OPTIMAL', extraComputations: ['TRAFFIC_ON_POLYLINE'],
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!routeResponse.ok) return res.status(502).json({ error: 'Traffic route could not be calculated' });
    const payload = await routeResponse.json() as { routes?: Array<{ duration?: string; staticDuration?: string; distanceMeters?: number; polyline?: { encodedPolyline?: string }; travelAdvisory?: { speedReadingIntervals?: Array<{ startPolylinePointIndex?: number; endPolylinePointIndex?: number; speed?: string }> } }> };
    const route = payload.routes?.[0];
    const durationSeconds = seconds(route?.duration);
    const staticDurationSeconds = seconds(route?.staticDuration);
    if (!route?.polyline?.encodedPolyline || durationSeconds <= 0 || !route.distanceMeters) return res.status(502).json({ error: 'No drivable route is available' });
    return res.status(200).json({ encodedPolyline: route.polyline.encodedPolyline, durationSeconds, staticDurationSeconds, distanceMeters: route.distanceMeters, speedReadingIntervals: route.travelAdvisory?.speedReadingIntervals ?? [] });
  } catch {
    return res.status(502).json({ error: 'Traffic route could not be calculated' });
  }
}
