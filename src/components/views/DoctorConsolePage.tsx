import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  Clock,
  FileText,
  Plus,
  ShieldAlert,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useC5Data } from '../../context/C5DataContext';
import type { C5StructuredMedicine, C5VisitDoc } from '../../services/c5DomainLogic';
import type { SupportedLanguage } from '../../types';
import { PriorityBadge, TRIAGE_LEVEL_META } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';

export const DoctorConsolePage: React.FC = () => {
  const { user } = useAuth();
  const {
    c5Queue,
    c5Visits,
    c5Patients,
    c5Triage,
    c5CarePlans,
    saveVisitConsultationNote,
    createDischargeSummary,
  } = useC5Data();

  const isAdmin = user?.role === 'Admin';
  const doctorId = user?.id || 'usr-demo-doctor';

  const assignedQueue = useMemo(() => {
    if (isAdmin) return c5Queue;
    const mine = c5Queue.filter(q => q.assignedDoctorId === doctorId);
    return mine.length > 0 ? mine : c5Queue;
  }, [c5Queue, doctorId, isAdmin]);

  const [selectedVisitId, setSelectedVisitId] = useState<string>(
    assignedQueue[0]?.visitId || c5Visits[0]?.visitId || '',
  );

  const selectedVisit = useMemo(
    () => c5Visits.find(v => v.visitId === selectedVisitId) || c5Visits[0],
    [c5Visits, selectedVisitId],
  );
  const selectedPatient = useMemo(
    () => c5Patients.find(p => p.patientId === selectedVisit?.patientId),
    [c5Patients, selectedVisit?.patientId],
  );
  const selectedTriage = useMemo(
    () => c5Triage.find(t => t.visitId === selectedVisit?.visitId),
    [c5Triage, selectedVisit?.visitId],
  );

  // Consultation notes state
  const [notes, setNotes] = useState(selectedVisit?.consultationNotes || '');
  const [visitStatus, setVisitStatus] = useState<C5VisitDoc['status']>(
    selectedVisit?.status || 'In Consultation',
  );
  const [adminAuditReason, setAdminAuditReason] = useState('');
  const [noteFeedback, setNoteFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Discharge summary state
  const [medicines, setMedicines] = useState<C5StructuredMedicine[]>([
    {
      medicineId: `med-${Date.now()}`,
      name: 'Metformin',
      dosage: '500 mg',
      frequency: 'Twice daily after meals',
      duration: '30 days',
    },
  ]);
  const [followUpText, setFollowUpText] = useState(
    'Follow up in OPD in 14 days with fasting blood glucose log',
  );
  const [warningSignsText, setWarningSignsText] = useState(
    'Return immediately for chest pain, severe shortness of breath, dizziness, or active bleeding',
  );
  const [summaryLanguage, setSummaryLanguage] = useState<SupportedLanguage>('en');
  const [summaryFeedback, setSummaryFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    verified?: boolean;
    notes?: string[];
  } | null>(null);

  const handleSelectVisit = (visitId: string) => {
    setSelectedVisitId(visitId);
    const v = c5Visits.find(item => item.visitId === visitId);
    if (v) {
      setNotes(v.consultationNotes || '');
      setVisitStatus(v.status);
    }
    setNoteFeedback(null);
    setSummaryFeedback(null);
  };

  const handleSaveNotes = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;
    const res = saveVisitConsultationNote({
      visitId: selectedVisit.visitId,
      notes,
      status: visitStatus,
      adminAuditReason,
    });
    if (!res.ok) {
      setNoteFeedback({ type: 'err', text: res.error });
    } else {
      setNoteFeedback({ type: 'ok', text: `Consultation notes saved for ${selectedVisit.patientName}.` });
    }
  };

  const handleAddMedicineRow = () => {
    setMedicines(prev => [
      ...prev,
      {
        medicineId: `med-${Date.now()}-${prev.length}`,
        name: '',
        dosage: '',
        frequency: '',
        duration: '14 days',
      },
    ]);
  };

  const handleCreateSummary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisit) return;
    const followUp = followUpText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);
    const warningSigns = warningSignsText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    const res = createDischargeSummary({
      patientId: selectedVisit.patientId,
      visitId: selectedVisit.visitId,
      medicines,
      followUp,
      warningSigns,
      language: summaryLanguage,
      adminAuditReason,
    });

    if (!res.ok) {
      setSummaryFeedback({ type: 'err', text: res.error });
      return;
    }

    setSummaryFeedback({
      type: 'ok',
      text: res.summary.verified
        ? 'Discharge summary created and passed faithfulness verification.'
        : 'Discharge summary drafted, but faithfulness check flagged items to review.',
      verified: res.summary.verified,
      notes: res.summary.faithfulnessNotes,
    });
  };

  const patientSummaries = useMemo(
    () =>
      selectedVisit
        ? c5CarePlans.filter(cp => cp.patientId === selectedVisit.patientId)
        : [],
    [c5CarePlans, selectedVisit],
  );

  return (
    <div className="space-y-5">
      <div className="bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-primary" aria-hidden="true" />
            <h1 className="text-base font-bold text-text">
              Doctor Consultation &amp; Discharge Console
            </h1>
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Priority-ordered assigned queue, consultation notes, and faithfulness-verified structured discharge summaries.
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Admin mode: clinical edits require an audit justification below.</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Assigned Queue */}
        <section className="lg:col-span-4 bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="text-sm font-bold text-text">
              Assigned Queue ({assignedQueue.length})
            </h2>
            <span className="text-[11px] text-text-muted">Sorted by level, wait</span>
          </div>

          {assignedQueue.length === 0 ? (
            <EmptyState
              title="No assigned visits"
              description="Patients triaged to your consultation queue will appear here."
              className="py-6"
            />
          ) : (
            <div className="space-y-2">
              {assignedQueue.map(item => {
                const active = item.visitId === selectedVisit?.visitId;
                return (
                  <button
                    key={item.visitId}
                    type="button"
                    onClick={() => handleSelectVisit(item.visitId)}
                    className={`w-full min-h-[44px] text-left p-3 rounded-xl border transition-colors text-xs space-y-1.5 ${
                      active
                        ? 'bg-primary/10 border-primary'
                        : 'bg-surface-muted border-border hover:bg-background'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-text">{item.token}</span>
                      <PriorityBadge priority={item.level as 1 | 2 | 3 | 4 | 5} />
                    </div>
                    <div className="font-bold text-text">{item.patientName}</div>
                    <div className="flex items-center justify-between text-text-muted">
                      <span>{item.department}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.status}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Consultation & Discharge Builder */}
        <section className="lg:col-span-8 space-y-5">
          {!selectedVisit ? (
            <div className="bg-surface border border-border rounded-xl p-6 shadow-xs">
              <EmptyState
                title="Select a patient visit"
                description="Choose a patient from the assigned queue to document consultation notes and create a discharge summary."
              />
            </div>
          ) : (
            <>
              {/* Patient & Triage Snapshot */}
              <div className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-text">{selectedVisit.patientName}</h2>
                    <p className="text-text-muted">
                      Visit {selectedVisit.visitId} · Status: <strong>{selectedVisit.status}</strong>
                      {selectedPatient && ` · ${selectedPatient.age}y ${selectedPatient.sex} · ${selectedPatient.phoneMasked}`}
                    </p>
                  </div>
                  {selectedTriage && (
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={selectedTriage.level as 1 | 2 | 3 | 4 | 5} />
                      <span className="px-2.5 py-1 rounded-lg bg-surface-muted border border-border font-semibold text-text">
                        {TRIAGE_LEVEL_META[selectedTriage.level as 1 | 2 | 3 | 4 | 5]?.label} · {selectedTriage.department}
                      </span>
                    </div>
                  )}
                </div>

                {selectedPatient && (
                  <div className="flex flex-wrap gap-3 text-text-muted pt-1">
                    <span>
                      <strong className="text-text">Conditions:</strong>{' '}
                      {selectedPatient.conditions.join(', ') || 'None'}
                    </span>
                    <span>
                      <strong className="text-text">Baseline Meds:</strong>{' '}
                      {selectedPatient.medications.join(', ') || 'None'}
                    </span>
                  </div>
                )}

                {selectedTriage && (
                  <div className="p-2.5 rounded-lg bg-surface-muted border border-border text-text-muted">
                    <strong className="text-text">Complaint:</strong> {selectedTriage.complaintText}
                  </div>
                )}
              </div>

              {isAdmin && (
                <div className="bg-surface border border-amber-300 dark:border-amber-800 rounded-xl p-4 text-xs space-y-1.5">
                  <label htmlFor="doc-admin-audit" className="block font-bold text-text">
                    Admin Clinical Edit Audit Justification (Required for Admin)
                  </label>
                  <input
                    id="doc-admin-audit"
                    type="text"
                    value={adminAuditReason}
                    onChange={e => setAdminAuditReason(e.target.value)}
                    placeholder="Enter mandatory audit reason for editing clinical records..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-background border border-border text-text"
                  />
                </div>
              )}

              {/* Consultation Notes */}
              <form
                onSubmit={handleSaveNotes}
                className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <ClipboardEdit className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-text">Consultation Notes</h3>
                  </div>
                  <select
                    aria-label="Visit status"
                    value={visitStatus}
                    onChange={e => setVisitStatus(e.target.value as C5VisitDoc['status'])}
                    className="min-h-[44px] px-3 rounded-lg bg-background border border-border text-xs font-semibold text-text"
                  >
                    {(['Triaged', 'In Consultation', 'Awaiting Lab', 'Awaiting Bed', 'Admitted', 'Discharged'] as C5VisitDoc['status'][]).map(st => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-consult-notes" className="block font-semibold text-text mb-1">
                    Clinical Assessment &amp; Plan
                  </label>
                  <textarea
                    id="doc-consult-notes"
                    rows={3}
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Document examination findings, diagnostic orders, and clinician judgment..."
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border text-text"
                  />
                </div>

                {noteFeedback?.type === 'err' && (
                  <PageErrorAlert
                    title="Could not save consultation notes"
                    message={noteFeedback.text}
                    onDismiss={() => setNoteFeedback(null)}
                  />
                )}
                {noteFeedback?.type === 'ok' && (
                  <p role="status" className="font-medium text-emerald-700 dark:text-emerald-300">
                    {noteFeedback.text}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-primary text-primary-contrast font-semibold hover:opacity-95"
                >
                  Save Consultation Notes
                </button>
              </form>

              {/* Discharge Summary / Care Plan */}
              <form
                onSubmit={handleCreateSummary}
                className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-text">
                      Create Structured Discharge Summary / Care Plan
                    </h3>
                  </div>
                  <select
                    aria-label="Summary language"
                    value={summaryLanguage}
                    onChange={e => setSummaryLanguage(e.target.value as SupportedLanguage)}
                    className="min-h-[44px] px-3 rounded-lg bg-background border border-border text-xs font-semibold text-text"
                  >
                    <option value="en">English (en)</option>
                    <option value="hi">Hindi (hi)</option>
                    <option value="te">Telugu (te)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-text">Structured Medicines</span>
                    <button
                      type="button"
                      onClick={handleAddMedicineRow}
                      className="min-h-[44px] px-3 inline-flex items-center gap-1 rounded-lg border border-border text-primary font-semibold hover:bg-surface-muted"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Medicine
                    </button>
                  </div>
                  {medicines.map((med, idx) => (
                    <div key={med.medicineId} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                      <input
                        type="text"
                        aria-label={`Medicine ${idx + 1} name`}
                        value={med.name}
                        onChange={e =>
                          setMedicines(prev =>
                            prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m)),
                          )
                        }
                        placeholder="Name"
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                      />
                      <input
                        type="text"
                        aria-label={`Medicine ${idx + 1} dosage`}
                        value={med.dosage}
                        onChange={e =>
                          setMedicines(prev =>
                            prev.map((m, i) => (i === idx ? { ...m, dosage: e.target.value } : m)),
                          )
                        }
                        placeholder="Dosage"
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                      />
                      <input
                        type="text"
                        aria-label={`Medicine ${idx + 1} frequency`}
                        value={med.frequency}
                        onChange={e =>
                          setMedicines(prev =>
                            prev.map((m, i) => (i === idx ? { ...m, frequency: e.target.value } : m)),
                          )
                        }
                        placeholder="Frequency"
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                      />
                      <input
                        type="text"
                        aria-label={`Medicine ${idx + 1} duration`}
                        value={med.duration}
                        onChange={e =>
                          setMedicines(prev =>
                            prev.map((m, i) => (i === idx ? { ...m, duration: e.target.value } : m)),
                          )
                        }
                        placeholder="Duration"
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-background border border-border text-text"
                      />
                      <button
                        type="button"
                        aria-label={`Remove medicine ${idx + 1}`}
                        onClick={() => setMedicines(prev => prev.filter((_, i) => i !== idx))}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-border text-danger hover:bg-red-50 dark:hover:bg-red-950/30 justify-self-start"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="doc-followup" className="block font-semibold text-text mb-1">
                      Follow-Up Instructions (one per line)
                    </label>
                    <textarea
                      id="doc-followup"
                      rows={3}
                      value={followUpText}
                      onChange={e => setFollowUpText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-background border border-border text-text"
                    />
                  </div>
                  <div>
                    <label htmlFor="doc-warnings" className="block font-semibold text-text mb-1">
                      Red-Flag Warning Signs (one per line)
                    </label>
                    <textarea
                      id="doc-warnings"
                      rows={3}
                      value={warningSignsText}
                      onChange={e => setWarningSignsText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-background border border-border text-text"
                    />
                  </div>
                </div>

                {summaryFeedback?.type === 'err' && (
                  <PageErrorAlert
                    title="Could not create discharge summary"
                    message={summaryFeedback.text}
                    onDismiss={() => setSummaryFeedback(null)}
                  />
                )}
                {summaryFeedback && summaryFeedback.type !== 'err' && (
                  <div
                    role="status"
                    className={`p-3 rounded-xl border space-y-1 ${
                      summaryFeedback.verified === false
                        ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{summaryFeedback.text}</span>
                    </div>
                    {summaryFeedback.notes?.map((n, i) => (
                      <p key={i}>{n}</p>
                    ))}
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-primary text-primary-contrast font-semibold hover:opacity-95"
                >
                  Generate &amp; Verify Discharge Summary
                </button>
              </form>

              <div className="bg-surface border border-border rounded-xl p-4 shadow-xs space-y-2 text-xs">
                <h3 className="font-bold text-text">
                  Issued Summaries for {selectedVisit.patientName} ({patientSummaries.length})
                </h3>
                {patientSummaries.length === 0 ? (
                  <EmptyState
                    title="No discharge summaries issued yet"
                    description="Create a structured discharge care plan above to share verified instructions with the patient."
                    className="py-6"
                  />
                ) : (
                  patientSummaries.map(cp => (
                    <div
                      key={cp.summaryId}
                      className="p-3 rounded-lg bg-surface-muted border border-border flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-text">{cp.summaryId}</span> ·{' '}
                        <span className="text-text-muted">
                          {cp.medicines.length} medicines · lang={cp.language}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          cp.verified
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                        }`}
                      >
                        {cp.verified ? 'Verified' : 'Unverified'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
