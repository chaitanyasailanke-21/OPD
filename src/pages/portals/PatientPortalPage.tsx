import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Pill,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useC5Data } from '../../context/C5DataContext';
import type { AdherenceStatus } from '../../services/c5DomainLogic';
import { EmptyState } from '../../components/ui/EmptyState';
import { PageErrorAlert } from '../../components/common/PageErrorAlert';

export const PatientPortalPage: React.FC = () => {
  const { user } = useAuth();
  const {
    c5Patients,
    c5Doctors,
    c5Appointments,
    c5CarePlans,
    c5AdherenceLogs,
    c5AmbulanceRequests,
    c5SelfChecks,
    submitSelfCheck,
    bookAppointment,
    cancelAppointment,
    logMedicineAdherence,
    requestAmbulance,
  } = useC5Data();

  const patientId = user?.linkedPatientIds?.[0] || user?.id || 'usr-demo-patient';
  const ownRecord = useMemo(
    () => c5Patients.find(p => p.patientId === patientId || p.patientId === user?.id),
    [c5Patients, patientId, user?.id],
  );

  // Scoped strictly to own records (C4 Patient invariant)
  const ownAppointments = useMemo(
    () => c5Appointments.filter(a => a.patientId === patientId || a.patientId === user?.id),
    [c5Appointments, patientId, user?.id],
  );
  const ownCarePlans = useMemo(
    () => c5CarePlans.filter(cp => cp.patientId === patientId || cp.patientId === user?.id),
    [c5CarePlans, patientId, user?.id],
  );
  const ownAdherence = useMemo(
    () => c5AdherenceLogs.filter(l => l.patientId === patientId || l.patientId === user?.id),
    [c5AdherenceLogs, patientId, user?.id],
  );
  const ownAmbulance = useMemo(
    () => c5AmbulanceRequests.filter(r => r.patientId === patientId || r.patientId === user?.id),
    [c5AmbulanceRequests, patientId, user?.id],
  );
  const ownSelfChecks = useMemo(
    () => c5SelfChecks.filter(s => s.patientId === user?.id || s.patientId === patientId),
    [c5SelfChecks, patientId, user?.id],
  );

  // Self Check state
  const [complaint, setComplaint] = useState('');
  const [selfCheckError, setSelfCheckError] = useState<string | null>(null);

  // Appointment Booking state
  const [selectedDoctorId, setSelectedDoctorId] = useState(c5Doctors[0]?.doctorId || '');
  const [slotDate, setSlotDate] = useState('2026-12-01');
  const [slotKey, setSlotKey] = useState(c5Doctors[0]?.schedule[0] || '0900');
  const [apptNotes, setApptNotes] = useState('');
  const [apptFeedback, setApptFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Adherence feedback
  const [medFeedback, setMedFeedback] = useState<string | null>(null);

  const selectedDoctor = useMemo(
    () => c5Doctors.find(d => d.doctorId === selectedDoctorId) || c5Doctors[0],
    [c5Doctors, selectedDoctorId],
  );

  const handleSelfCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (complaint.trim().length < 3) {
      setSelfCheckError('Please describe your symptoms in at least 3 characters.');
      return;
    }
    setSelfCheckError(null);
    submitSelfCheck(complaint);
    setComplaint('');
  };

  const handleBookAppointment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) {
      setApptFeedback({ type: 'err', text: 'Please select a doctor.' });
      return;
    }
    const res = bookAppointment({
      patientId,
      patientName: ownRecord?.name || user?.name || 'Demo Patient',
      doctorId: selectedDoctor.doctorId,
      slotDate,
      slotKey,
      notes: apptNotes,
    });
    if (!res.ok) {
      setApptFeedback({ type: 'err', text: res.error });
    } else {
      setApptFeedback({
        type: 'ok',
        text: `Booked ${selectedDoctor.name} on ${slotDate} at ${slotKey.slice(0, 2)}:${slotKey.slice(2, 4)}.`,
      });
      setApptNotes('');
    }
  };

  const handleLogMedicine = (medicineId: string, medicineName: string, status: AdherenceStatus) => {
    logMedicineAdherence({
      patientId,
      medicineId,
      medicineName,
      status,
    });
    setMedFeedback(
      status === 'Missed'
        ? `Logged ${medicineName} as Missed — a care alert has been created.`
        : `Logged ${medicineName} as ${status}.`,
    );
  };

  const latestPlan = ownCarePlans[0];

  return (
    <div className="space-y-6">
      {/* Header & C4 Boundary Notice */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-lg font-bold text-text">
              Patient Health Portal — {ownRecord?.name || user?.name}
            </h1>
          </div>
          <p className="text-xs text-text-muted">
            Run an advisory self check, book OPD appointments, view your own verified care plan, and log your medicines.
          </p>
          {ownRecord && (
            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              <span className="px-2 py-0.5 rounded-md bg-surface-muted border border-border font-medium">
                {ownRecord.age} yrs · {ownRecord.sex}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-surface-muted border border-border font-mono">
                {ownRecord.phoneMasked}
              </span>
              {ownRecord.isSynthetic && (
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800 font-semibold">
                  Synthetic Demo Profile
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            requestAmbulance({
              patientId,
              patientName: ownRecord?.name || user?.name || 'Patient',
            })
          }
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-danger text-white text-xs font-bold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
        >
          <Ambulance className="w-4 h-4" aria-hidden="true" />
          <span>Request Emergency Ambulance</span>
        </button>
      </div>

      {/* Active Ambulance Dispatch Status */}
      {ownAmbulance.length > 0 && (
        <section aria-label="Ambulance request status" className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
              <Ambulance className="w-4 h-4" />
              <span>Your Ambulance Request ({ownAmbulance[0].requestId})</span>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-surface border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200">
              Status: {ownAmbulance[0].status} · ETA {ownAmbulance[0].etaMin} min
            </span>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Self Check */}
        <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-text">Advisory Symptom Self Check</h2>
            </div>
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Advisory only
            </span>
          </div>

          <form onSubmit={handleSelfCheckSubmit} className="space-y-3">
            <div>
              <label htmlFor="patient-self-check-input" className="block text-xs font-semibold text-text mb-1">
                Describe how you are feeling
              </label>
              <textarea
                id="patient-self-check-input"
                rows={3}
                value={complaint}
                onChange={e => setComplaint(e.target.value)}
                placeholder="e.g., Mild fever and dry cough for 2 days, or chest discomfort..."
                className="w-full min-h-[88px] px-3 py-2 rounded-xl bg-background border border-border text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            {selfCheckError && (
              <PageErrorAlert
                message={selfCheckError}
                onDismiss={() => setSelfCheckError(null)}
              />
            )}
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-contrast text-xs font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
            >
              Run Self Check
            </button>
          </form>

          {ownSelfChecks.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider">
                Your Recent Self Checks
              </h3>
              {ownSelfChecks.slice(0, 3).map(sc => (
                <div
                  key={sc.checkId}
                  className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                    sc.abstained
                      ? 'bg-amber-50/70 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800'
                      : 'bg-surface-muted border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-text">{sc.suggestedDepartment}</span>
                    <span className="px-2 py-0.5 rounded-md bg-surface border border-border font-semibold text-xs">
                      {sc.urgencyHint}
                    </span>
                  </div>
                  <p className="text-text-muted italic">&ldquo;{sc.complaintText}&rdquo;</p>
                  <ul className="list-disc pl-4 space-y-0.5 text-text-muted">
                    {sc.guidance.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 2. Book Appointments */}
        <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-sm font-bold text-text">Book Appointment</h2>
            </div>
            <span className="text-xs text-text-muted">Double-booking protected</span>
          </div>

          <form onSubmit={handleBookAppointment} className="space-y-3 text-xs">
            <div>
              <label htmlFor="appt-doctor" className="block font-semibold text-text mb-1">
                Doctor (Hospital Placeholder Roster)
              </label>
              <select
                id="appt-doctor"
                value={selectedDoctor?.doctorId || ''}
                onChange={e => {
                  const docId = e.target.value;
                  setSelectedDoctorId(docId);
                  const found = c5Doctors.find(d => d.doctorId === docId);
                  if (found?.schedule[0]) setSlotKey(found.schedule[0]);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-background border border-border text-text"
              >
                {c5Doctors.map(d => (
                  <option key={d.doctorId} value={d.doctorId}>
                    {d.name} · {d.department}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="appt-date" className="block font-semibold text-text mb-1">
                  Date
                </label>
                <input
                  id="appt-date"
                  type="date"
                  value={slotDate}
                  onChange={e => setSlotDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-background border border-border text-text"
                  required
                />
              </div>

              <div>
                <label htmlFor="appt-slot" className="block font-semibold text-text mb-1">
                  Time Slot
                </label>
                <select
                  id="appt-slot"
                  value={slotKey}
                  onChange={e => setSlotKey(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-background border border-border text-text"
                >
                  {(selectedDoctor?.schedule || ['0900', '0930', '1000']).map(s => (
                    <option key={s} value={s}>
                      {s.slice(0, 2)}:{s.slice(2, 4)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="appt-notes" className="block font-semibold text-text mb-1">
                Visit Reason (Optional)
              </label>
              <input
                id="appt-notes"
                type="text"
                value={apptNotes}
                onChange={e => setApptNotes(e.target.value)}
                placeholder="e.g., Follow-up blood sugar review"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-background border border-border text-text"
              />
            </div>

            {apptFeedback && (
              apptFeedback.type === 'err' ? (
                <PageErrorAlert
                  message={apptFeedback.text}
                  onDismiss={() => setApptFeedback(null)}
                />
              ) : (
                <div
                  role="status"
                  className="p-2.5 rounded-xl border text-xs font-medium bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
                >
                  {apptFeedback.text}
                </div>
              )
            )}

            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-primary-contrast text-xs font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
            >
              Confirm Appointment Slot
            </button>
          </form>

          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider">
              Your Appointments ({ownAppointments.length})
            </h3>
            {ownAppointments.length === 0 ? (
              <EmptyState
                icon={<Calendar className="w-7 h-7" />}
                title="No appointments booked yet"
                description="Choose a doctor and time slot above to book your outpatient visit."
              />
            ) : (
              <div className="space-y-2">
                {ownAppointments.map(appt => (
                  <div
                    key={appt.apptId}
                    className="p-3 rounded-xl bg-surface-muted border border-border flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-text truncate">{appt.doctorName}</div>
                      <div className="text-text-muted">
                        {appt.department} · {appt.slotDate} at {appt.slotKey.slice(0, 2)}:{appt.slotKey.slice(2, 4)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-surface border border-border">
                        {appt.status}
                      </span>
                      {appt.status === 'Booked' && (
                        <button
                          type="button"
                          onClick={() => cancelAppointment(appt.apptId)}
                          className="min-h-[44px] px-3 text-danger hover:underline font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* 3. Own Care Plan & Discharge Summary */}
      <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-text">Your Care Plan &amp; Discharge Summary</h2>
          </div>
          {latestPlan && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                latestPlan.verified
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800'
              }`}
            >
              {latestPlan.verified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              {latestPlan.verified ? 'Faithfulness Verified' : 'Pending Verification'}
            </span>
          )}
        </div>

        {!latestPlan ? (
          <EmptyState
            icon={<FileText className="w-7 h-7" />}
            title="No care plan issued yet"
            description="Your verified discharge medicines, follow-up steps, and warning signs will appear here once finalized by your clinician."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-surface-muted border border-border space-y-2">
              <div className="font-bold text-text flex items-center gap-1.5">
                <Pill className="w-3.5 h-3.5 text-primary" />
                <span>Prescribed Medicines</span>
              </div>
              <ul className="space-y-2">
                {latestPlan.medicines.map(med => (
                  <li key={med.medicineId} className="p-2 rounded-lg bg-surface border border-border">
                    <div className="font-bold text-text">
                      {med.name} ({med.dosage})
                    </div>
                    <div className="text-text-muted">
                      {med.frequency} · {med.duration}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-muted border border-border space-y-2">
              <div className="font-bold text-text flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-primary" />
                <span>Follow-Up Plan</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-text-muted">
                {latestPlan.followUp.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900 space-y-2">
              <div className="font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Warning Signs (Return Immediately)</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-rose-950 dark:text-rose-100">
                {latestPlan.warningSigns.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      {/* 4. Log Own Medicines */}
      <section className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-text">Log Your Medicines</h2>
          </div>
          <span className="text-xs text-text-muted">
            Missed doses notify your care alert feed
          </span>
        </div>

        {medFeedback && (
          <div role="status" className="p-2.5 rounded-xl bg-surface-muted border border-border text-xs font-medium text-text">
            {medFeedback}
          </div>
        )}

        {(latestPlan?.medicines || []).length === 0 ? (
          <EmptyState
            icon={<Pill className="w-7 h-7" />}
            title="No prescribed medicines to log"
            description="Once your care plan includes prescribed medications, you can record taken or missed doses here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(latestPlan?.medicines || []).map(med => (
              <div
                key={med.medicineId}
                className="p-3.5 rounded-xl bg-surface-muted border border-border space-y-2.5"
              >
                <div>
                  <div className="text-xs font-bold text-text">
                    {med.name} · {med.dosage}
                  </div>
                  <div className="text-xs text-text-muted">{med.frequency}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['Taken', 'Late', 'Skipped', 'Missed'] as AdherenceStatus[]).map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleLogMedicine(med.medicineId, `${med.name} ${med.dosage}`, status)}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        status === 'Taken'
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800'
                          : status === 'Missed'
                            ? 'bg-red-50 text-red-900 border-red-200 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-200 dark:border-red-800'
                            : 'bg-surface text-text border-border hover:bg-background'
                      }`}
                    >
                      Mark {status}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {ownAdherence.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-bold text-text-muted uppercase tracking-wider">
              Recent Adherence History
            </h3>
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {ownAdherence.slice(0, 6).map(log => (
                <div
                  key={log.logId}
                  className="px-3.5 py-2.5 bg-surface flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-text">{log.medicineName}</span>
                    <span className="text-text-muted ml-2">
                      Due {new Date(log.dueAt).toLocaleString()}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                      log.status === 'Taken'
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                        : log.status === 'Missed'
                          ? 'bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                    }`}
                  >
                    {log.status === 'Missed' && <XCircle className="w-3 h-3" />}
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

