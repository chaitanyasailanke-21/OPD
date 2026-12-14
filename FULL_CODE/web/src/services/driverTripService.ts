import { requireSupabase } from '../lib/supabase';

function tokenHex(bytes: Uint8Array) { return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join(''); }

export async function createDriverTrip(ambulanceNo: string, patientRef = 'Unknown patient') {
  const token = tokenHex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const tokenHash = tokenHex(new Uint8Array(digest));
  const client = requireSupabase();
  const { data, error } = await client.from('ambulance_trips').insert({
    ambulance_no: ambulanceNo.trim().slice(0, 40),
    patient_ref: patientRef.trim().slice(0, 80) || 'Unknown patient',
    status: 'requested',
    token_hash: tokenHash,
    expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
  }).select('id').single();
  if (error) throw error;
  return { id: data.id as string, token };
}

export async function driverUpdate(token: string, lat: number | null, lng: number | null, status: 'accepted' | 'on_the_way' | 'arrived') {
  const { data, error } = await requireSupabase().rpc('driver_update', {
    p_token: token, p_lat: lat, p_lng: lng, p_status: status,
  });
  if (error) throw error;
  return data === true;
}
