import React, { useMemo, useState } from 'react';
import { CalendarPlus, CheckCircle2, Lock, PhoneCall, RefreshCw, ShieldCheck } from 'lucide-react';
import { useC5Data } from '../../context/C5DataContext';
import {
  type C5ReadmissionDoc,
  redactTriageInternalsForCoordinator,
} from '../../services/c5DomainLogic';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

export const CareCoordinatorPage: React.FC = () => {
  const {
    c5Readmissions,
    c5Triage,
    c5Doctors,
    c5Appointments,
    updateReadmissionCall,
    bookAppointment,
  } = useC5Data();

  const [selectedId, setSelectedId] = useState(c5Readmissions[0]?.readmissionId || '');
  const selectedItem = useMemo(
    () => c5Readmissions.find(r => r.readmissionId === selectedId) || c5Readmissions[0],
    [c5Readmissions, selectedId],
  );

  const [callStatus, setCallStatus] = useState<C5ReadmissionDoc['callStatus']>(
    selectedItem?.callStatus || 'Pending Call',
  );
  const [callNote, setCallNote] = useState(selectedItem?.lastCallNote || '');
  const [callFeedback, setCallFeedback] = useState<string | null>(null);

  // Follow-up booking state
  const [doctorId, setDoctorId] = useState(c5Doctors[0]?.doctorId || '');
  const [slotDate, setSlotDate] = useState('2026-12-02');
  const [slotKey, setSlotKey] = useState(c5Doctors[0]?.schedule[0] || '0930');
  const [apptFeedback, setApptFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const redactedSummaries = useMemo(
    () => c5Triage.map(t => redactTriageInternalsForCoordinator(t)),
    [c5Triage],
  );

  const handleSelect = (item: C5ReadmissionDoc) => {
    setSelectedId(item.readmissionId);
    setCallStatus(item.callStatus);
    setCallNote(item.lastCallNote);
    setCallFeedback(null);
    setApptFeedback(null);
  };

  const handleLogCall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    updateReadmissionCall({
      readmissionId: selectedItem.readmissionId,
      callStatus,
      lastCallNote: callNote.trim() || 'Call status updated',
    });
    setCallFeedback(`Logged coordinator call (${callStatus}) for ${selectedItem.patientName}.`);
  };

  const handleBookFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    const res = bookAppointment({
      patientId: selectedItem.patientId,
      patientName: selectedItem.patientName,
      doctorId,
      slotDate,
      slotKey,
      notes: 'Care coordinator post-discharge follow-up',
    });
    if (!res.ok) {
      setApptFeedback({ type: 'err', text: res.error });
      return;
    }
    updateReadmissionCall({
      readmissionId: selectedItem.readmissionId,
      callStatus: 'Follow-Up Booked',
      lastCallNote: `${callNote.trim() ? `${callNote.trim()} · ` : ''}Follow-up booked (${res.appointment.apptId})`,
      followUpApptId: res.appointment.apptId,
    });
    setCallStatus('Follow-Up Booked');
    setApptFeedback({
      type: 'ok',
      text: `Follow-up booked (${res.appointment.apptId}) and linked to readmission record.`,
    });
  };

  const selectedDoctor = c5Doctors.find(d => d.doctorId === doctorId) || c5Doctors[0];

  return (
    <div className="space-y-5">
      <div className="bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-base font-bold text-text">
              Care Coordinator — Readmission &amp; Follow-Up Console
            </h1>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Track post-discharge readmission risks, log follow-up outreach calls, and schedule follow-up appointments.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-muted border border-border text-xs text-text-muted">
          <Lock className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Triage internals (raw vitals, rule IDs, model scores) are redacted</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Readmission List */}
        <section className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-text border-b border-border pb-2.5">
            Readmission Outreach List ({c5Readmissions.length})
          </h2>

          {c5Readmissions.length === 0 ? (
            <EmptyState
              title="No readmission outreach tasks"
              description="Discharged patients flagged for coordinator follow-up will appear here."
              className="py-6"
            />
          ) : (
            <div className="space-y-2.5">
              {c5Readmissions.map(item => {
                const active = item.readmissionId === selectedItem?.readmissionId;
                return (
                  <button
                    key={item.readmissionId}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className={`w-full min-h-[44px] text-left p-3.5 rounded-xl border transition-colors text-xs space-y-1.5 ${
                      active
                        ? 'bg-primary/10 border-primary'
                        : 'bg-surface-muted border-border hover:bg-background'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-text">{item.patientName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.riskBand === 'High'
                            ? 'bg-rose-600 text-white'
                            : item.riskBand === 'Moderate'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {item.riskBand} Risk
                      </span>
                    </div>
                    <div className="text-text-muted">
                      Discharged {item.dischargeDate} · Status: <strong>{item.callStatus}</strong>
                    </div>
                    <p className="text-text-muted">{item.redactedClinicalSummary}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Call Logger & Follow-Up Booking */}
        <section className="lg:col-span-7 space-y-5">
          {!selectedItem ? (
            <div className="bg-surface border border-border rounded-xl p-6 shadow-xs">
              <EmptyState
                title="Select a patient for outreach"
                description="Choose a patient from the readmission outreach list to log calls or schedule a follow-up slot."
              />
            </div>
          ) : (
            <>
              <form
                onSubmit={handleLogCall}
                className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                  <PhoneCall className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-bold text-text">
                    Log Outreach Call — {selectedItem.patientName}
                  </h2>
                </div>

                <div>
                  <label htmlFor="coord-call-status" className="block font-semibold text-text mb-1">
                    Call Outcome
                  </label>
                  <select
                    id="coord-call-status"
                    value={callStatus}
                    onChange={e => setCallStatus(e.target.value as C5ReadmissionDoc['callStatus'])}
                    className="w-full min-h-[44px] px-3 py-1.5 rounded-lg bg-background border border-border text-text"
                  >
                    <option value="Pending Call">Pending Call</option>
                    <option value="Reached">Reached</option>
                    <option value="No Answer">No Answer</option>
                    <option value="Follow-Up Booked">Follow-Up Booked</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="coord-call-note" className="block font-semibold text-text mb-1">
                    Call Note
                  </label>
                  <textarea
                    id="coord-call-note"
                    rows={3}
                    value={callNote}
                    onChange={e => setCallNote(e.target.value)}
                    placeholder="Record patient/caregiver response, medicine adherence check, or follow-up plan..."
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border text-text"
                  />
                </div>

                {callFeedback && (
                  <p role="status" className="text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    {callFeedback}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-primary text-primary-contrast font-semibold hover:opacity-95"
                >
                  Save Call Log
                </button>
              </form>

              <form
                onSubmit={handleBookFollowUp}
                className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                  <CalendarPlus className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-bold text-text">Book Follow-Up Appointment</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="coord-doc" className="block font-semibold text-text mb-1">
                      Doctor
                    </label>
                    <select
                      id="coord-doc"
                      value={selectedDoctor?.doctorId || ''}
                      onChange={e => {
                        setDoctorId(e.target.value);
                        const d = c5Doctors.find(item => item.doctorId === e.target.value);
                        if (d?.schedule[0]) setSlotKey(d.schedule[0]);
                      }}
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                    >
                      {c5Doctors.map(d => (
                        <option key={d.doctorId} value={d.doctorId}>
                          {d.name} ({d.department})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="coord-date" className="block font-semibold text-text mb-1">
                      Date
                    </label>
                    <input
                      id="coord-date"
                      type="date"
                      value={slotDate}
                      onChange={e => setSlotDate(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                    />
                  </div>
                  <div>
                    <label htmlFor="coord-slot" className="block font-semibold text-text mb-1">
                      Slot
                    </label>
                    <select
                      id="coord-slot"
                      value={slotKey}
                      onChange={e => setSlotKey(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                    >
                      {(selectedDoctor?.schedule || ['0900', '0930']).map(s => (
                        <option key={s} value={s}>
                          {s.slice(0, 2)}:{s.slice(2, 4)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {apptFeedback?.type === 'err' && (
                  <PageErrorAlert
                    title="Could not book follow-up slot"
                    message={apptFeedback.text}
                    onDismiss={() => setApptFeedback(null)}
                  />
                )}
                {apptFeedback?.type === 'ok' && (
                  <p role="status" className="font-medium text-emerald-700 dark:text-emerald-300">
                    {apptFeedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-primary text-primary-contrast font-semibold hover:opacity-95"
                >
                  Book Follow-Up Slot
                </button>
              </form>
            </>
          )}

          {/* Redacted Routing Context */}
          <div className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-text">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>Redacted Visit Routing Summaries ({redactedSummaries.length})</span>
            </div>
            {redactedSummaries.length === 0 ? (
              <EmptyState
                title="No visit routing summaries"
                description="Redacted department routing context for triaged visits will appear here."
                className="py-6"
              />
            ) : (
              <div className="space-y-1.5">
                {redactedSummaries.map(r => (
                  <div
                    key={r.visitId}
                    className="p-2.5 rounded-lg bg-surface-muted border border-border flex items-center justify-between gap-2"
                  >
                    <span className="font-mono text-text-muted">{r.visitId}</span>
                    <span className="text-text">{r.summaryText}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="text-[11px] text-text-muted pt-1">
              Active follow-up appointments in system: {c5Appointments.length}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
