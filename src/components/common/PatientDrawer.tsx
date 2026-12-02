import React, { useState } from 'react';
import { 
  X, 
  User, 
  Activity, 
  Heart, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Check, 
  RefreshCw, 
  ShieldCheck, 
  ChevronRight,
  Send,
  BedDouble
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { AcuityPriority } from '../../types';
import { PriorityBadge, TRIAGE_LEVEL_META } from '../ui/Badge';

export const PatientDrawer: React.FC = () => {
  const { selectedPatient, setSelectedPatientId, reviewTriage, markTriageReviewStatus, activeRole, beds } = useHospital();
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [overridePriority, setOverridePriority] = useState<AcuityPriority>(2);
  const [overrideReason, setOverrideReason] = useState('');

  if (!selectedPatient) return null;

  const assignedBed = beds.find(b => b.id === selectedPatient.assignedBedId);
  const levelMeta = TRIAGE_LEVEL_META[selectedPatient.acuityPriority];

  const handleConfirmReview = () => {
    reviewTriage(selectedPatient.id, 'confirm');
  };

  const handleOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideReason.trim()) return;
    reviewTriage(selectedPatient.id, 'override', overridePriority, overrideReason);
    setShowOverrideForm(false);
    setOverrideReason('');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={() => setSelectedPatientId(null)}
      />

      {/* Drawer Panel */}
      <aside 
        aria-label={`Encounter Details: ${selectedPatient.name}`}
        className="relative w-full max-w-xl bg-surface text-text shadow-2xl h-full flex flex-col z-10 border-l border-border animate-in slide-in-from-right duration-200"
      >
        {/* Drawer Header */}
        <div className="p-4 bg-[#0D2346] text-white flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-teal-400 font-bold border border-slate-700">
              <User className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">{selectedPatient.name}</h2>
                <span className="text-xs text-slate-300 font-mono">({selectedPatient.mrn})</span>
              </div>
              <p className="text-xs text-slate-300">
                {selectedPatient.age} yrs â€¢ {selectedPatient.gender} â€¢ <strong className="text-teal-300">{selectedPatient.department}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedPatientId(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Close drawer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm">
          {/* Priority & Clinician Review Status Card */}
          <div className="bg-surface-muted border border-border rounded-xl p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">Acuity & Triage Status</span>
              <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                selectedPatient.clinicianReviewStatus === 'Clinician Confirmed'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800'
                  : selectedPatient.clinicianReviewStatus === 'Clinician Overridden'
                  ? 'bg-purple-100 text-purple-800 border border-purple-300 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-800'
                  : 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800'
              }`}>
                {selectedPatient.clinicianReviewStatus}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <PriorityBadge priority={selectedPatient.acuityPriority} className="text-sm px-3 py-1.5" />
              <div>
                <p className="font-semibold text-text text-sm">
                  {levelMeta.label}
                </p>
                <p className="text-xs text-text-muted">
                  Arrival: {selectedPatient.arrivalTime} â€¢ Current: <span className="font-medium text-text">{selectedPatient.status}</span>
                </p>
              </div>
            </div>

            {selectedPatient.triageNotes && (
              <div className="mt-3 text-xs bg-white p-2.5 rounded-lg border border-slate-200 text-slate-700">
                <span className="font-semibold text-teal-700">Decision Support Notes: </span>
                {selectedPatient.triageNotes}
              </div>
            )}

            {selectedPatient.triageDecisionReason && (
              <div className={`mt-2 text-xs p-2.5 rounded-lg border ${
                selectedPatient.clinicianReviewStatus === 'Clinician Overridden'
                  ? 'bg-purple-50 border-purple-200 text-purple-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}>
                <span className="font-semibold">
                  {selectedPatient.clinicianReviewStatus === 'Clinician Overridden'
                    ? 'Nurse / Clinician Override Reason: '
                    : 'Nurse / Clinician Acceptance Reason: '}
                </span>
                {selectedPatient.triageDecisionReason}
              </div>
            )}

            {selectedPatient.clinicianOverrideReason &&
              selectedPatient.clinicianOverrideReason !== selectedPatient.triageDecisionReason && (
              <div className="mt-2 text-xs bg-purple-50 p-2.5 rounded-lg border border-purple-200 text-purple-900">
                <span className="font-semibold">Clinician Override Rationale: </span>
                {selectedPatient.clinicianOverrideReason}
              </div>
            )}

            {/* Clinician Review Actions (Doctor or Nurse role) */}
            <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-2">
              <button
                onClick={() => markTriageReviewStatus(selectedPatient.id, 'Clinician Confirmed', `Reviewed and approved by ${activeRole}`)}
                className={`min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-xs transition-colors ${
                  selectedPatient.clinicianReviewStatus === 'Clinician Confirmed'
                    ? 'bg-[#15803D] text-white'
                    : 'bg-primary hover:opacity-90 text-primary-contrast'
                }`}
                title="Mark triage recommendation as formally reviewed and approved"
              >
                <Check className="w-4 h-4" />
                <span>Mark Reviewed (Sign-Off)</span>
              </button>

              <button
                onClick={() => markTriageReviewStatus(selectedPatient.id, 'Needs Clinician Review', `Flagged by ${activeRole} for secondary physician review`)}
                className={`min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedPatient.clinicianReviewStatus === 'Needs Clinician Review'
                    ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800'
                    : 'bg-surface hover:bg-surface-muted border-border text-text'
                }`}
                title="Flag patient as requiring senior clinician review"
              >
                <AlertCircle className="w-4 h-4 text-warning" />
                <span>Needs Clinician Review</span>
              </button>

              <button
                onClick={() => setShowOverrideForm(!showOverrideForm)}
                className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 bg-surface hover:bg-surface-muted text-text border border-border rounded-lg text-xs font-semibold transition-colors"
                title="Manually override triage level with justification"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Override Level</span>
              </button>
            </div>

            {/* Inline Override Form */}
            {showOverrideForm && (
              <form onSubmit={handleOverrideSubmit} className="mt-3 p-3 bg-surface rounded-lg border border-border space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-text">Assign Clinician Triage Level:</label>
                  <select
                    value={overridePriority}
                    onChange={(e) => setOverridePriority(Number(e.target.value) as AcuityPriority)}
                    className="min-h-[44px] bg-surface-muted border border-border rounded-lg px-3 py-2 text-xs font-bold text-text"
                  >
                    <option value={1}>L1 Resuscitation</option>
                    <option value={2}>L2 Emergent</option>
                    <option value={3}>L3 Urgent</option>
                    <option value={4}>L4 Less urgent</option>
                    <option value={5}>L5 Non-urgent</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-text block mb-1">
                    Mandatory Clinical Reason for Override:
                  </label>
                  <input
                    type="text"
                    required
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="e.g. Atypical presentation, silent ischemia or severe pain"
                    className="w-full min-h-[44px] text-sm px-3 py-2 bg-surface-muted border border-border rounded-lg text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOverrideForm(false)}
                    className="min-h-[44px] px-3.5 py-2 text-xs text-text-muted hover:text-text hover:bg-surface-muted rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 py-2 text-xs bg-primary text-primary-contrast font-semibold rounded-lg hover:opacity-90"
                  >
                    Submit Clinical Override
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Chief Complaint */}
          <div>
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Chief Complaint & Intake</h3>
            <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl text-slate-800 space-y-2">
              <p>{selectedPatient.chiefComplaint}</p>
              {(selectedPatient.knownConditions?.length || selectedPatient.currentMedicines?.length) ? (
                <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-3 text-[11px] text-slate-600">
                  {selectedPatient.knownConditions && selectedPatient.knownConditions.length > 0 && (
                    <span>
                      <strong className="text-slate-700">Conditions:</strong> {selectedPatient.knownConditions.join(', ')}
                    </span>
                  )}
                  {selectedPatient.currentMedicines && selectedPatient.currentMedicines.length > 0 && (
                    <span>
                      <strong className="text-slate-700">Medicines:</strong> {selectedPatient.currentMedicines.join(', ')}
                    </span>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {selectedPatient.triageSnapshot && (selectedPatient.triageSnapshot.redFlags.length > 0 || selectedPatient.triageSnapshot.warnings.length > 0) && (
            <div className="space-y-2">
              {selectedPatient.triageSnapshot.redFlags.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-900">
                  <span className="font-bold uppercase tracking-wider text-[10px] block mb-1">Triage Red Flags</span>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {selectedPatient.triageSnapshot.redFlags.map((flag, i) => (
                      <li key={i}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}
              {selectedPatient.triageSnapshot.warnings.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                  <span className="font-bold uppercase tracking-wider text-[10px] block mb-1">Sanitization & Clinical Warnings</span>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {selectedPatient.triageSnapshot.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Vital Signs Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-500" />
                <span>Physiological Parameters (Sanitized Triage Vitals)</span>
              </h3>
              <span className="text-[11px] text-slate-400">Captured on intake</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[11px] text-slate-400 block">Heart Rate</span>
                {selectedPatient.vitals.heartRate > 0 ? (
                  <span className={`text-base font-bold ${selectedPatient.vitals.heartRate > 110 || selectedPatient.vitals.heartRate < 50 ? 'text-rose-600' : 'text-slate-800'}`}>
                    {selectedPatient.vitals.heartRate} <span className="text-xs font-normal text-slate-500">bpm</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">Missing</span>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[11px] text-slate-400 block">Blood Pressure</span>
                {selectedPatient.vitals.bloodPressureSys > 0 && selectedPatient.vitals.bloodPressureDia > 0 ? (
                  <span className={`text-base font-bold ${selectedPatient.vitals.bloodPressureSys < 90 || selectedPatient.vitals.bloodPressureSys > 180 ? 'text-rose-600' : 'text-slate-800'}`}>
                    {selectedPatient.vitals.bloodPressureSys}/{selectedPatient.vitals.bloodPressureDia}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">Missing</span>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[11px] text-slate-400 block">SpO2 (Pulse Ox)</span>
                {selectedPatient.vitals.spO2 > 0 ? (
                  <span className={`text-base font-bold ${selectedPatient.vitals.spO2 < 92 ? 'text-rose-600' : 'text-emerald-700'}`}>
                    {selectedPatient.vitals.spO2}%
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">Missing</span>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[11px] text-slate-400 block">Resp Rate</span>
                {selectedPatient.vitals.respiratoryRate > 0 ? (
                  <span className={`text-base font-bold ${selectedPatient.vitals.respiratoryRate > 24 ? 'text-amber-700' : 'text-slate-800'}`}>
                    {selectedPatient.vitals.respiratoryRate} <span className="text-xs font-normal text-slate-500">/min</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">Missing</span>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[11px] text-slate-400 block">Core Temp</span>
                {selectedPatient.vitals.temperatureC > 0 ? (
                  <span className={`text-base font-bold ${selectedPatient.vitals.temperatureC >= 38.5 ? 'text-rose-600' : 'text-slate-800'}`}>
                    {selectedPatient.vitals.temperatureC}Â°C
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">Missing</span>
                )}
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-center">
                <span className="text-[11px] text-slate-400 block">Glasgow Coma</span>
                {selectedPatient.vitals.gcs ? (
                  <span className={`text-base font-bold ${selectedPatient.vitals.gcs < 14 ? 'text-amber-700' : 'text-slate-800'}`}>
                    {selectedPatient.vitals.gcs} <span className="text-xs font-normal text-slate-500">/15</span>
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-amber-700">Missing</span>
                )}
              </div>
            </div>
          </div>

          {/* Bed Allocation Status */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BedDouble className="w-5 h-5 text-teal-600" />
              <div>
                <span className="text-xs font-bold text-slate-700 block">Bed Assignment</span>
                <span className="text-xs text-slate-500">
                  {assignedBed ? `${assignedBed.code} (${assignedBed.ward})` : 'No permanent inpatient bed assigned yet'}
                </span>
              </div>
            </div>
            {assignedBed ? (
              <span className="px-2.5 py-1 rounded bg-teal-100 text-teal-800 text-xs font-semibold">
                {assignedBed.careLevel}
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 text-xs font-semibold">
                In ED / OPD Holding
              </span>
            )}
          </div>

          {/* Patient Journey Timeline */}
          <div>
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5 mb-3">
              <Clock className="w-3.5 h-3.5 text-teal-600" />
              <span>Care Pathway Journey Timeline</span>
            </h3>

            <div className="relative pl-6 space-y-4 border-l-2 border-slate-200 ml-2">
              {selectedPatient.journey.map((event, idx) => (
                <div key={event.id || idx} className="relative group">
                  <span className={`absolute -left-[31px] top-0.5 w-4 h-4 rounded-full border-2 bg-white flex items-center justify-center ${
                    event.completed ? 'border-teal-600 text-teal-600' : 'border-slate-300 text-slate-300'
                  }`}>
                    {event.completed ? (
                      <CheckCircle2 className="w-3 h-3 fill-teal-600 text-white" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                    )}
                  </span>
                  
                  <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-slate-800">{event.stage}</span>
                      <span className="text-slate-400 font-mono text-[11px]">{event.timestamp}</span>
                    </div>
                    <p className="text-xs text-slate-600 mb-1">{event.notes}</p>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <span>Location: <strong className="text-slate-600">{event.location}</strong></span>
                      <span>â€¢</span>
                      <span>Staff: <strong className="text-slate-600">{event.performer}</strong></span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-4 bg-surface-muted border-t border-border flex items-center justify-between">
          <span className="text-xs text-text-muted">
            Encounter ID: <span className="font-mono text-text">{selectedPatient.id}</span>
          </span>
          <button
            onClick={() => setSelectedPatientId(null)}
            className="min-h-[44px] px-4 py-2 bg-primary hover:opacity-90 text-primary-contrast text-xs font-semibold rounded-lg transition-colors"
          >
            Close Details
          </button>
        </div>
      </aside>
    </div>
  );
};
