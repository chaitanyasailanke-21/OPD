import React from 'react';
import { BedDouble, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { localApi } from '../../lib/localApi';
import { DEFAULT_WAIT_CAPS, validateWaitCaps, type QueueWaitCaps } from '../../triage/queueOrder';

/** Admin settings entry point. Configuration is stored in the local SQLite database. */
export const SettingsPage: React.FC = () => {
  const [caps, setCaps] = useState<QueueWaitCaps>(DEFAULT_WAIT_CAPS);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!localApi) return;
    void localApi.from('settings').select('value').eq('key', 'queue_wait_caps').maybeSingle().then(({ data }) => {
      const value = data?.value as Partial<QueueWaitCaps> | undefined;
      if (value && validateWaitCaps({ ...DEFAULT_WAIT_CAPS, ...value })) setCaps({ ...DEFAULT_WAIT_CAPS, ...value });
    });
  }, []);
  const update = (key: keyof QueueWaitCaps, value: string) => setCaps(current => ({ ...current, [key]: Math.max(1, Math.min(60, Number(value) || 1)) }));
  const saveCaps = async () => {
    if (!localApi || !validateWaitCaps(caps)) { setMessage('Wait caps must be whole numbers from 1 to 60 minutes.'); return; }
    setSaving(true);
    const { error } = await localApi.from('settings').upsert({ key: 'queue_wait_caps', value: caps });
    if (error) setMessage('Could not save wait caps. Confirm Admin access and database setup.');
    else { await localApi.from('audit_log').insert({ action: 'queue_wait_caps_updated', target: 'queue_wait_caps', details: caps }); setMessage('Queue wait caps saved.'); }
    setSaving(false);
  };
  return <main className="mx-auto max-w-4xl space-y-5">
    <header className="rounded-lg border border-border bg-surface p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
        <h1 className="text-xl font-semibold text-text">Admin settings</h1>
      </div>
      <p className="mt-2 text-sm text-text-muted">
        Staff access is managed through local staff authentication. This app does not create accounts or expose patient data controls here.
      </p>
    </header>

    <section className="rounded-lg border border-border bg-surface p-5">
      <h2 className="font-semibold text-text">Bed configuration</h2>
      <p className="mt-1 text-sm text-text-muted">Add wards and bed blocks or enable and disable beds.</p>
      <Link to="/staff/bed-setup" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white">
        <BedDouble className="h-4 w-4" aria-hidden="true" />
        Open Bed Setup
      </Link>
    </section>

    <section className="rounded-lg border border-border bg-surface p-5">
      <h2 className="font-semibold text-text">Queue wait targets</h2>
      <p className="mt-1 text-sm text-text-muted">Level 1 is immediate. Other wait targets are limited to 60 minutes.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {([['level2', 'Level 2'], ['level3', 'Level 3'], ['level4And5', 'Levels 4–5']] as const).map(([key, label]) => <label key={key} className="text-sm">{label} minutes<input type="number" min="1" max="60" step="1" value={caps[key]} onChange={event => update(key, event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label>)}
      </div>
      <button type="button" onClick={() => void saveCaps()} disabled={saving} className="mt-4 min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save wait targets'}</button>
      {message && <p role="status" className="mt-3 text-sm text-text-muted">{message}</p>}
    </section>

    <p className="text-sm text-text-muted">Decision support only. A clinician decides.</p>
  </main>;
};
