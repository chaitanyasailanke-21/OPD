/** Great-circle distance and estimated time at a nominal 30 km/h. */
export function calcEta(lat: number, lng: number, hospLat: number, hospLng: number, speedKmh = 30): { distanceKm: number; etaMinutes: number } {
  const R = 6371;
  const dLat = ((hospLat - lat) * Math.PI) / 180;
  const dLng = ((hospLng - lng) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((hospLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const distanceKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const etaMinutes = Math.round((distanceKm / speedKmh) * 60);
  return { distanceKm: Math.round(distanceKm * 10) / 10, etaMinutes };
}
