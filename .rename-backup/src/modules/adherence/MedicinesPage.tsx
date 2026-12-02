/**
 * MedicinesPage.tsx — /app/medicines
 * P17: Medication adherence tracking for patients and caregivers.
 * Who sees it: Patient (own), Caregiver (linked patients), Nurse
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Check, X, Clock, PlusCircle, Bell, Pill } from 'lucide-react';
import {
  generateSchedule, classifyDose, detectMissed, adherencePct, computeInsights, buildCaregiverAlert,
} from './adherenceEngine';
import type { MedicineSchedule, DoseEvent, TimeSlot, CaregiverAlert } from './types';
import { TIME_SLOT_HOURS } from './types';
import { useAuth } from '../../context/AuthContext';

// ── Storage key ───────────────────────────────────────────────────────────────
const MEDS_KEY = 'aims-medicines';
const EVENTS_KEY = 'aims-dose-events';
const ALERTS_KEY = 'aims-caregiver-alerts';

function loadMeds(): MedicineSchedule[] {
  try { return JSON.parse(localStorage.getItem(MEDS_KEY) ?? '[]'); } catch { return []; }
}
function saveMeds(meds: MedicineSchedule[]) { localStorage.setItem(MEDS_KEY, JSON.stringify(meds)); }
function loadEvents(): DoseEvent[] {
  try {
    const raw = JSON.parse(localStorage.getItem(EVENTS_KEY) ?? '[]') as Array<Record<string, unknown>>;
    return raw.map(e => ({ ...e, dueTime: new Date(e.dueTime as string), takenTime: e.takenTime ? new Date(e.takenTime as string) : undefined })) as DoseEvent[];
  } catch { return []; }
}
function saveEvents(events: DoseEvent[]) { localStorage.setItem(EVENTS_KEY, JSON.stringify(events)); }
function loadAlerts(): CaregiverAlert[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ALERTS_KEY) ?? '[]') as Array<Record<string, unknown>>;
    return raw.map(a => ({ ...a, missedAt: new Date(a.missedAt as string) })) as CaregiverAlert[];
  } catch { return []; }
}
function saveAlerts(alerts: CaregiverAlert[]) { localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts)); }

function todayStr() { return new Date().toISOString().split('T')[0]; }

// Suppress unused import warning — classifyDose and adherencePct are exported from the engine
// and used indirectly via computeInsights; keep them available for future direct use.
void classifyDose;
void adherencePct;
void TIME_SLOT_HOURS;

// ── Add medicine modal ────────────────────────────────────────────────────────
function AddMedicineModal({ patientId, onAdd, onClose }: { patientId: string; onAdd: (m: MedicineSchedule) => void; onClose: () => void; }) {
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [times, setTimes] = useState<TimeSlot[]>(['morning']);
  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState('ongoing');
  const [withFood, setWithFood] = useState<'with' | 'without' | 'either'>('either');
  const [error, setError] = useState('');

  function handleSave() {
    if (!name.trim()) { setError('Medicine name is required'); return; }
    if (!dose.trim()) { setError('Dose is required'); return; }
    if (!times.length) { setError('Select at least one time'); return; }
    const med: MedicineSchedule = {
      id: `med-${Date.now()}`,
      patientId,
      name: name.trim(),
      dose: dose.trim(),
      times,
      startDate,
      endDate,
      withFood,
      active: true,
      createdAt: new Date().toISOString(),
    };
    onAdd(med);
    onClose();
  }

  const toggleTime = (slot: TimeSlot) => {
    setTimes(prev => prev.includes(slot) ? prev.filter(t => t !== slot) : [...prev, slot]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" role="dialog" aria-label="Add medicine">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
        <h2 className="text-[20px] font-semibold text-[#12263F]">Add medicine</h2>
        {error && <p className="text-red-600 text-sm" role="alert">{error}</p>}

        <div>
          <label htmlFor="med-name" className="block text-sm font-medium text-[#12263F] mb-1">Medicine name *</label>
          <input id="med-name" type="text" value={name} onChange={e => setName(e.target.value)} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
        </div>
        <div>
          <label htmlFor="med-dose" className="block text-sm font-medium text-[#12263F] mb-1">Dose *</label>
          <input id="med-dose" type="text" value={dose} onChange={e => setDose(e.target.value)} placeholder="e.g. 500 mg" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
        </div>
        <div>
          <span className="block text-sm font-medium text-[#12263F] mb-2">Times *</span>
          <div className="flex gap-2 flex-wrap">
            {(['morning', 'afternoon', 'evening', 'night'] as TimeSlot[]).map(slot => (
              <label key={slot} className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={times.includes(slot)} onChange={() => toggleTime(slot)} className="w-4 h-4" />
                <span className="text-sm capitalize">{slot}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="start-date" className="block text-sm font-medium text-[#12263F] mb-1">Start date</label>
            <input id="start-date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
          </div>
          <div>
            <label htmlFor="end-date" className="block text-sm font-medium text-[#12263F] mb-1">End date</label>
            <input id="end-date" type="text" value={endDate} onChange={e => setEndDate(e.target.value)} placeholder="YYYY-MM-DD or ongoing" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
          </div>
        </div>
        <div>
          <label htmlFor="with-food" className="block text-sm font-medium text-[#12263F] mb-1">With food</label>
          <select id="with-food" value={withFood} onChange={e => setWithFood(e.target.value as 'with' | 'without' | 'either')} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]">
            <option value="with">After food</option>
            <option value="without">Before food</option>
            <option value="either">Either</option>
          </select>
        </div>
        <div className="flex gap-3 pt-2">
          <button onClick={handleSave} className="flex-1 min-h-[44px] bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium text-sm">Save medicine</button>
          <button onClick={onClose} className="flex-1 min-h-[44px] border border-[#CBD5E1] text-[#12263F] rounded-lg hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] text-sm">Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ── Progress ring ─────────────────────────────────────────────────────────────
function ProgressRing({ taken, total }: { taken: number; total: number }) {
  const pct = total > 0 ? taken / total : 0;
  const r = 28, cx = 36, cy = 36, strokeWidth = 6;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct);
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="72" height="72" aria-label={`${taken} of ${total} doses taken`}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#E5E7EB" strokeWidth={strokeWidth} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#0B5FA5" strokeWidth={strokeWidth}
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 36 36)" />
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize="13" fontWeight="bold" fill="#12263F">{taken}/{total}</text>
      </svg>
      <span className="text-xs text-[#5B6B7F]">doses taken today</span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function MedicinesPage() {
  const { user } = useAuth();
  const patientId = user?.id ?? 'demo-patient';
  const isCaregiver = user?.role === 'Caregiver';

  useEffect(() => { document.title = 'My Medicines — Arundhathi Hospital'; }, []);

  const [medicines, setMedicines] = useState<MedicineSchedule[]>(() => loadMeds());
  const [events, setEvents] = useState<DoseEvent[]>(() => loadEvents());
  const [caregiverAlerts, setCaregiverAlerts] = useState<CaregiverAlert[]>(() => loadAlerts());
  const [showAddModal, setShowAddModal] = useState(false);
  const [tab, setTab] = useState<'today' | 'insights'>('today');
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [inAppBanner, setInAppBanner] = useState<string | null>(null);

  // Build today's events from medicines
  const todayEvents = useCallback((): DoseEvent[] => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const activeMeds = medicines.filter(m => {
      const start = new Date(m.startDate);
      const end = m.endDate === 'ongoing' ? new Date('2099-12-31') : new Date(m.endDate);
      return start <= tomorrow && end >= today;
    });

    // Generate and merge with existing event states
    const generated: DoseEvent[] = [];
    activeMeds.forEach(med => {
      const slots = generateSchedule(med, today, today);
      slots.forEach(evt => {
        const existing = events.find(e => e.id === evt.id);
        generated.push(existing ?? evt);
      });
    });
    return generated;
  }, [medicines, events]);

  const todayEvts = todayEvents();
  const takenToday = todayEvts.filter(e => e.status === 'taken').length;

  // Detect missed and create caregiver alerts
  useEffect(() => {
    const missed = detectMissed(events, new Date());
    const updatedEvents = events.map(e => {
      if (missed.some(m => m.id === e.id)) return { ...e, status: 'missed' as const };
      return e;
    });
    if (missed.length) {
      const newAlerts: CaregiverAlert[] = [];
      missed.forEach(m => {
        const alert = buildCaregiverAlert({
          caregiverId: 'caregiver-demo',
          patientId: m.patientId,
          patientName: user?.name ?? 'Patient',
          medicineId: m.medicineId,
          medicineName: m.medicineName,
          existingAlerts: caregiverAlerts,
          now: new Date(),
        });
        if (alert) newAlerts.push(alert);
      });
      if (newAlerts.length) {
        const all = [...caregiverAlerts, ...newAlerts];
        setCaregiverAlerts(all);
        saveAlerts(all);
        setInAppBanner(`Missed dose: ${missed[0].medicineName}`);
      }
      saveEvents(updatedEvents);
      setEvents(updatedEvents);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleAddMedicine(med: MedicineSchedule) {
    const updated = [...medicines, med];
    setMedicines(updated);
    saveMeds(updated);
  }

  function markDose(eventId: string, status: 'taken' | 'skipped') {
    const updated = events.map(e => e.id === eventId
      ? { ...e, status, takenTime: status === 'taken' ? new Date() : undefined }
      : e
    );

    // Also add it if not already in events (freshly generated)
    if (!updated.some(e => e.id === eventId)) {
      const todayEv = todayEvts.find(e => e.id === eventId);
      if (todayEv) updated.push({ ...todayEv, status, takenTime: status === 'taken' ? new Date() : undefined });
    }

    setEvents(updated);
    saveEvents(updated);
  }

  function requestNotifications() {
    if (typeof Notification === 'undefined') { setInAppBanner('Notifications not supported on this device.'); return; }
    Notification.requestPermission().then(perm => {
      setNotifPermission(perm);
      if (perm === 'granted') setInAppBanner('Notifications enabled!');
      else setInAppBanner('Notifications were not enabled. We will show in-app reminders.');
    });
  }

  const timeSlots: TimeSlot[] = ['morning', 'afternoon', 'evening', 'night'];
  const slotLabels: Record<TimeSlot, string> = { morning: 'Morning (8:00 AM)', afternoon: 'Afternoon (1:00 PM)', evening: 'Evening (6:00 PM)', night: 'Night (10:00 PM)' };

  const insights = computeInsights(events, medicines);

  // Caregiver view
  if (isCaregiver) {
    return (
      <main id="main-content" className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <h1 className="text-[28px] font-semibold text-[#12263F]">My patients — adherence</h1>
        <p className="text-sm text-[#5B6B7F]">Showing linked patients only. You can view adherence, not clinical notes.</p>
        <div className="border border-[#CBD5E1] rounded-lg bg-white p-5">
          <p className="font-medium text-[#12263F] mb-3">{user?.name ?? 'Patient'} (Demo patient)</p>
          <ProgressRing taken={takenToday} total={Math.max(todayEvts.length, 1)} />
          {todayEvts.filter(e => e.status === 'missed').length > 0 && (
            <p className="text-sm text-red-700 mt-2 font-medium">{todayEvts.filter(e => e.status === 'missed').length} dose(s) missed today</p>
          )}
        </div>
        <p className="text-sm text-[#5B6B7F]">Decision support only. A clinician decides.</p>
      </main>
    );
  }

  return (
    <main id="main-content" className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      {showAddModal && <AddMedicineModal patientId={patientId} onAdd={handleAddMedicine} onClose={() => setShowAddModal(false)} />}

      {inAppBanner && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center justify-between gap-3" role="alert">
          <p className="text-sm text-blue-900 flex items-center gap-2"><Bell className="w-4 h-4" aria-hidden="true" /> {inAppBanner}</p>
          <button onClick={() => setInAppBanner(null)} className="text-blue-600 hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] rounded"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-semibold text-[#12263F]">My Medicines</h1>
        <button onClick={() => setShowAddModal(true)} className="inline-flex items-center gap-2 min-h-[44px] px-4 bg-[#0B5FA5] text-white text-sm rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
          <PlusCircle className="w-4 h-4" aria-hidden="true" /> Add medicine
        </button>
      </div>

      {/* Notification permission */}
      {notifPermission === 'default' && (
        <div className="border border-[#CBD5E1] rounded-lg p-4 flex items-center justify-between gap-3 bg-[#F7F9FC]">
          <p className="text-sm text-[#12263F]">Enable reminders to get notified when it's time for your medicine.</p>
          <button onClick={requestNotifications} className="flex-shrink-0 min-h-[44px] px-4 border border-[#0B5FA5] text-[#0B5FA5] text-sm rounded-lg hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">Enable reminders</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-[#CBD5E1]" role="tablist">
        {(['today', 'insights'] as const).map(t => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`min-h-[44px] px-5 text-sm font-medium border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] capitalize ${tab === t ? 'border-[#0B5FA5] text-[#0B5FA5]' : 'border-transparent text-[#5B6B7F] hover:text-[#12263F]'}`}>
            {t}
          </button>
        ))}
      </div>

      {/* TODAY TAB */}
      {tab === 'today' && (
        <div className="space-y-6">
          <div className="flex items-center gap-6">
            <ProgressRing taken={takenToday} total={Math.max(todayEvts.length, 1)} />
            {medicines.length === 0 && (
              <p className="text-sm text-[#5B6B7F]">No medicines added yet. Click &quot;Add medicine&quot; to get started.</p>
            )}
          </div>

          {timeSlots.map(slot => {
            const slotEvts = todayEvts.filter(e => e.timeSlot === slot);
            if (!slotEvts.length) return null;
            return (
              <div key={slot}>
                <h2 className="text-sm font-semibold text-[#5B6B7F] uppercase tracking-wide mb-2">{slotLabels[slot]}</h2>
                <ul className="divide-y divide-[#CBD5E1] border border-[#CBD5E1] rounded-lg bg-white">
                  {slotEvts.map(evt => {
                    const now = new Date();
                    const _isUpcoming = evt.dueTime > now;
                    void _isUpcoming;
                    const statusIcon =
                      evt.status === 'taken'   ? <Check className="w-5 h-5 text-green-600" aria-hidden="true" />
                    : evt.status === 'missed'   ? <X className="w-5 h-5 text-red-500" aria-hidden="true" />
                    : evt.status === 'skipped'  ? <X className="w-5 h-5 text-[#5B6B7F]" aria-hidden="true" />
                    : <Clock className="w-5 h-5 text-[#5B6B7F]" aria-hidden="true" />;
                    return (
                      <li key={evt.id} className="p-4 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          {statusIcon}
                          <div>
                            <p className="font-medium text-[#12263F]">{evt.medicineName} {evt.dose}</p>
                            <p className="text-xs text-[#5B6B7F]">
                              {evt.withFood === 'with' ? 'After food' : evt.withFood === 'without' ? 'Before food' : ''}
                              {evt.takenTime ? ` · Taken at ${evt.takenTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                            </p>
                          </div>
                        </div>
                        {evt.status === 'scheduled' && (
                          <div className="flex gap-2">
                            <button onClick={() => markDose(evt.id, 'taken')} className="min-h-[44px] px-3 text-sm bg-green-600 text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600">Take</button>
                            <button onClick={() => markDose(evt.id, 'skipped')} className="min-h-[44px] px-3 text-sm border border-[#CBD5E1] text-[#5B6B7F] rounded-lg hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">Skip</button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          {/* Smart pillbox simulator */}
          {medicines.length > 0 && (
            <div className="border border-[#CBD5E1] rounded-lg bg-white p-5">
              <h2 className="text-[16px] font-semibold text-[#12263F] mb-1">Smart pillbox (demo)</h2>
              <p className="text-xs text-[#5B6B7F] mb-4">Tap a compartment to simulate an IoT smart pillbox. This logs a dose automatically.</p>
              <div className="flex gap-3 flex-wrap">
                {timeSlots.map(slot => {
                  const evt = todayEvts.find(e => e.timeSlot === slot && e.status === 'scheduled');
                  return evt ? (
                    <button key={slot} onClick={() => markDose(evt.id, 'taken')}
                      className="min-h-[64px] w-28 border-2 border-[#CBD5E1] rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-medium text-[#12263F] hover:border-[#0B5FA5] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] transition-colors"
                      aria-label={`Log ${slot} dose as taken`}
                    >
                      <Pill className="w-6 h-6 text-[#0B5FA5]" aria-hidden="true" />
                      <span className="capitalize">{slot}</span>
                    </button>
                  ) : null;
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* INSIGHTS TAB */}
      {tab === 'insights' && (
        <div className="space-y-5">
          {!insights ? (
            <p className="text-[#5B6B7F] text-sm">Add medicines and log doses to see insights.</p>
          ) : (
            <>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
                  <p className="text-xs text-[#5B6B7F] mb-1">This week</p>
                  <p className="text-2xl font-semibold text-[#12263F]">{insights.weeklyAdherence}%</p>
                  <p className="text-xs text-[#5B6B7F] mt-0.5">adherence (trend: {insights.trend})</p>
                </div>
                <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
                  <p className="text-xs text-[#5B6B7F] mb-1">Best time of day</p>
                  <p className="text-2xl font-semibold capitalize text-[#12263F]">{insights.bestTimeOfDay ?? '—'}</p>
                </div>
                <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
                  <p className="text-xs text-[#5B6B7F] mb-1">Most missed</p>
                  <p className="text-sm font-semibold text-[#12263F]">{insights.mostMissedMedicine ?? 'None this week'}</p>
                </div>
              </div>
              <div className="border border-[#CBD5E1] rounded-lg bg-white p-4">
                <p className="text-sm font-semibold text-[#12263F] mb-1">Tip</p>
                <p className="text-sm text-[#5B6B7F]">{insights.tip}</p>
              </div>
            </>
          )}
        </div>
      )}

      <p className="text-sm text-[#5B6B7F] border-t border-[#CBD5E1] pt-4">Decision support only. A clinician decides.</p>
    </main>
  );
}
