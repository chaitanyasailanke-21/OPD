import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { driverUpdate } from '../services/driverTripService';
import { supabaseRpcMessage } from '../services/supabaseRpcMessage';

function driverRpcError(error: unknown): string {
  const rpcError = error && typeof error === 'object' && 'code' in error ? error as { code?: string } : null;
  return supabaseRpcMessage(rpcError, 'driver_update', 'FULL_CODE/supabase/008_staff_workflow_rpcs.sql')
    ?? 'Location update failed. Check the connection.';
}

export const DriverPage: React.FC = () => {
  const { token = '' } = useParams();
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState<'accepted' | 'on_the_way' | 'arrived'>('accepted');
  const [message, setMessage] = useState('Location sharing is off.');
  const latest = useRef<{ lat: number; lng: number } | null>(null);
  const statusRef = useRef(status);
  const watchId = useRef<number | null>(null);
  const timerId = useRef<number | null>(null);
  const stopped = useRef(false);

  const stop = () => {
    stopped.current = true;
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    if (timerId.current !== null) window.clearInterval(timerId.current);
    watchId.current = null;
    timerId.current = null;
    setSharing(false);
  };
  useEffect(() => () => stop(), []);

  const start = () => {
    if (!navigator.geolocation) { setMessage('Location is unavailable in this browser.'); return; }
    stopped.current = false;
    setMessage('Waiting for location permission…');
    watchId.current = navigator.geolocation.watchPosition(position => {
      latest.current = { lat: position.coords.latitude, lng: position.coords.longitude };
      setMessage('Location sharing is active.');
      // Send the first fix immediately so staff do not wait for the five-second heartbeat.
      void driverUpdate(token, latest.current.lat, latest.current.lng, statusRef.current)
        .then(ok => { if (!ok) { setMessage('This driver link is expired or invalid.'); stop(); } })
        .catch(error => setMessage(driverRpcError(error)));
    }, () => { setMessage('Location permission was denied or lost.'); stop(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    timerId.current = window.setInterval(() => {
      if (!latest.current || stopped.current) return;
      const point = latest.current;
      void driverUpdate(token, point.lat, point.lng, statusRef.current).then(ok => {
        if (!ok) { setMessage('This driver link is expired or invalid.'); stop(); }
      }).catch(error => { setMessage(driverRpcError(error)); });
    }, 5000);
    setSharing(true);
  };

  const updateStatus = async (next: 'accepted' | 'on_the_way' | 'arrived') => {
    try {
      const ok = await driverUpdate(token, latest.current?.lat ?? null, latest.current?.lng ?? null, next);
      if (!ok) { setMessage('This driver link is expired or invalid.'); stop(); return; }
      setStatus(next);
      statusRef.current = next;
      setMessage(next === 'arrived' ? 'Arrival recorded. Location sharing stopped.' : `Status updated: ${next === 'accepted' ? 'Accepted' : 'On the way'}.`);
      if (next === 'arrived') stop();
    } catch (error) { setMessage(driverRpcError(error)); }
  };

  return <main className="mx-auto max-w-xl space-y-5 px-4 py-10"><header><h1 className="text-2xl font-semibold">Ambulance driver update</h1><p className="mt-2 text-sm text-text-muted">This one-time link shares location with staff for up to six hours.</p></header><section className="space-y-4 rounded-lg border border-border bg-surface p-5"><p role="status" className="text-sm">{message}</p><div className="flex flex-wrap gap-2"><button type="button" disabled={sharing || status === 'arrived'} onClick={start} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">Start sharing</button><button type="button" disabled={!sharing} onClick={stop} className="min-h-11 rounded-lg border border-border px-4 text-sm">Stop sharing</button></div><div className="flex flex-wrap gap-2 border-t border-border pt-4"><button type="button" onClick={() => void updateStatus('accepted')} className="min-h-11 rounded-lg border border-border px-3 text-sm">Accepted</button><button type="button" onClick={() => void updateStatus('on_the_way')} className="min-h-11 rounded-lg border border-border px-3 text-sm">On the way</button><button type="button" onClick={() => void updateStatus('arrived')} className="min-h-11 rounded-lg border border-border px-3 text-sm">Arrived</button></div><p className="text-xs text-text-muted">Location is sent every 5 seconds while sharing is active. Decision support only. A clinician decides.</p></section></main>;
};
