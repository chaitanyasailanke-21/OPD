import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type RawTriageIntake } from '../../triage/intake';
import { useAdvancedTriage } from '../../triage/useAdvancedTriage';
import { useHospital } from '../../context/HospitalContext';
import { createArrivalTimestamp, createVisitCode } from '../../triage/visitIdentity';
import { ConditionSuggestions } from '../common/ConditionSuggestions';
import { SymptomLanguageChips, symptomTextForId } from '../common/SymptomLanguageChips';
import { MEDICINE_CATALOG } from '../../data/medicineCatalog';
import { TriageEvidence } from '../common/TriageEvidence';

interface Props { onClose: () => void }

export const QuickTriageDialog: React.FC<Props> = ({ onClose }) => {
  const navigate = useNavigate();
  const { submitNewTriageCase } = useHospital();
  const dialog = useRef<HTMLDivElement>(null);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [ageMonths, setAgeMonths] = useState('');
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Other');
  const [pregnancy, setPregnancy] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [arrivalMode, setArrivalMode] = useState<'walk_in' | 'family' | 'ambulance' | 'bike' | 'car' | 'auto' | 'cab' | 'private_vehicle' | 'taxi' | 'walking' | ''>('');
  const [complaint, setComplaint] = useState('');
  const [knownConditions, setKnownConditions] = useState('');
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [currentMedicines, setCurrentMedicines] = useState('');
  const [medicineSearch, setMedicineSearch] = useState('');
  const [selectedMedicines, setSelectedMedicines] = useState<string[]>([]);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [visitCode] = useState(createVisitCode);
  // Capture arrival time once for this intake; the elapsed timer is display-only.
  const [arrivalTimestamp] = useState(createArrivalTimestamp);
  const [showVitals, setShowVitals] = useState(false);
  const [vitals, setVitals] = useState<NonNullable<RawTriageIntake['vitals']>>({ heartRate: '', bloodPressureSys: '', bloodPressureDia: '', spO2: '', respiratoryRate: '', temperatureC: '', gcs: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 250);
    dialog.current?.querySelector<HTMLElement>('input')?.focus();
    return () => { window.clearInterval(id); };
  }, [startedAt]);

  const rawIntake = useMemo<RawTriageIntake>(() => {
    const ageYears = Math.max(0, Number(age) || 0);
    const months = ageYears < 2 ? Math.max(0, Math.min(23, Number(ageMonths) || 0)) : 0;
    const conditions = [...new Set([...knownConditions.split(',').map(value => value.trim()).filter(Boolean), ...selectedConditions])];
    const medicines = [...new Set([...currentMedicines.split(',').map(value => value.trim()).filter(Boolean), ...selectedMedicines])];
    const fullComplaint = [complaint.trim(), ...selectedSymptoms.map(symptomTextForId).filter((value): value is string => Boolean(value))].filter(Boolean).join('. ');
    return {
      visitId: visitCode,
      arrivalTimestamp,
      ageYears: ageYears,
      ageMonths: months,
      sex,
      pregnant: pregnancy,
      arrivalMode,
      complaint: fullComplaint,
      knownConditions: conditions,
      currentMedications: medicines,
      vitals,
    };
  }, [age, ageMonths, sex, pregnancy, arrivalMode, vitals, complaint, knownConditions, selectedConditions, currentMedicines, selectedMedicines, selectedSymptoms, visitCode, arrivalTimestamp]);
  const { result: evaluation, status: modelStatus, errorMessage: modelError } = useAdvancedTriage(rawIntake);
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
    const target = event.target as HTMLElement;
    const onEditableField = target.matches('input, textarea, select, [contenteditable="true"]');
    if (!event.ctrlKey && !event.altKey && !event.metaKey && !onEditableField) {
      if (event.key.toLowerCase() === 'v') { event.preventDefault(); setShowVitals(value => !value); return; }
      if (['m', 'f', 'o'].includes(event.key.toLowerCase())) {
        const nextSex = event.key.toLowerCase() === 'm' ? 'Male' : event.key.toLowerCase() === 'f' ? 'Female' : 'Other';
        setSex(nextSex);
        if (nextSex === 'Male') setPregnancy('no');
        return;
      }
    }
    if (event.key !== 'Tab' || !dialog.current) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])')];
    const first = items[0], last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  const accept = async (event: React.FormEvent) => {
    event.preventDefault();
    if (modelStatus !== 'ready' && !evaluation.abstained) { setError(modelStatus === 'loading' ? 'Wait for the trained triage model to finish.' : 'The trained triage model is unavailable. Reconnect before saving.'); return; }
    if (age.trim() === '') { setError('Enter age in completed years. Enter 0 for an infant.'); return; }
    if (Number(age) < 2 && ageMonths.trim() === '') { setError('Enter completed months for a child under 2 years.'); return; }
    if (!arrivalMode) { setError('Select how the patient arrived.'); return; }
    const conditions = [...new Set([...knownConditions.split(',').map(value => value.trim()).filter(Boolean), ...selectedConditions])];
    const medicines = [...new Set([...currentMedicines.split(',').map(value => value.trim()).filter(Boolean), ...selectedMedicines])];
    const fullComplaint = [complaint.trim(), ...selectedSymptoms.map(symptomTextForId).filter((value): value is string => Boolean(value))].filter(Boolean).join('. ');
    try { await submitNewTriageCase({ name: name.trim(), age: Math.max(0, Number(age) || 0), ageMonths: Number(age) < 2 && ageMonths !== '' ? Math.max(0, Math.min(23, Number(ageMonths))) : null, gender: sex, pregnant: sex === 'Male' ? 'no' : pregnancy, arrivalMode, arrivalTimestamp, visitCode, department: evaluation.department, chiefComplaint: fullComplaint, knownConditions: conditions, currentMedicines: medicines, triageResult: evaluation, vitals: {
      heartRate: Number(vitals.heartRate) || 0, bloodPressureSys: Number(vitals.bloodPressureSys) || 0, bloodPressureDia: Number(vitals.bloodPressureDia) || 0,
      spO2: Number(vitals.spO2) || 0, respiratoryRate: Number(vitals.respiratoryRate) || 0, temperatureC: Number(vitals.temperatureC) || 0, gcs: Number(vitals.gcs) || 0,
    } }); } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Could not save this visit. Check your staff session and database connection.'); return; }
    onClose();
    navigate('/staff/queues');
  };
  const updateVital = (key: keyof NonNullable<RawTriageIntake['vitals']>, value: string) => setVitals(current => ({ ...current, [key]: value }));

  return <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="quick-triage-title" onKeyDown={onKeyDown} className="my-auto w-full max-w-2xl rounded-lg border border-border bg-surface p-5 text-text shadow-xl">
      <div className="mb-4 flex items-center justify-between gap-3"><div><h2 id="quick-triage-title" className="text-lg font-semibold">Quick triage</h2><p className="text-xs text-text-muted">Elapsed {elapsed}s · M/F/O selects sex · V opens vitals · Esc closes</p></div><button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-border px-3 text-sm">Close</button></div>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs"><span>Visit ID<br/><strong className="font-mono text-sm">{visitCode}</strong></span><span>Arrival time<br/><strong className="text-sm">{new Date(arrivalTimestamp).toLocaleString()}</strong></span></div>
      <form onSubmit={accept} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Name<input autoComplete="off" value={name} onChange={e => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Age in completed years<input type="number" min="0" max="120" step="1" value={age} onChange={e => setAge(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Sex<select value={sex} onChange={e => { const nextSex = e.target.value as typeof sex; setSex(nextSex); if (nextSex === 'Male') setPregnancy('no'); }} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option>Other</option><option>Female</option><option>Male</option></select></label></div>
        {Number(age) < 2 && <label className="block text-sm">Age in completed months (under 2 years)<input type="number" min="0" max="23" step="1" value={ageMonths} onChange={e => setAgeMonths(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label>}
        <div className="grid gap-3 sm:grid-cols-2">{sex !== 'Male' && (<label className="text-sm">Pregnant?<select value={pregnancy} onChange={e => setPregnancy(e.target.value as typeof pregnancy)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option value="unknown">Not known / not asked</option><option value="no">No</option><option value="yes">Yes</option></select></label>)}<div className="text-sm">Arrival mode<div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Arrival mode">{([['walk_in','Walk-in'],['family','Family'],['ambulance','Ambulance'],['bike','Bike'],['car','Car'],['auto','Auto'],['cab','Cab'],['private_vehicle','Private vehicle'],['taxi','Taxi'],['walking','Walking']] as const).map(([value,label]) => <button key={value} type="button" aria-pressed={arrivalMode === value} onClick={() => setArrivalMode(value)} className={`min-h-9 rounded border px-2 text-xs ${arrivalMode === value ? 'border-primary bg-primary text-white' : 'border-border'}`}>{label}</button>)}</div></div></div>
        <label className="block text-sm">Complaint<textarea value={complaint} onChange={e => setComplaint(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
        <SymptomLanguageChips selected={selectedSymptoms} onToggle={id => setSelectedSymptoms(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])} />
        <div className="grid gap-3 sm:grid-cols-2"><div className="text-sm">Known conditions<input value={knownConditions} onChange={e => setKnownConditions(e.target.value)} placeholder="Type a condition or add from search" className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"/><div className="mt-2"><ConditionSuggestions onSelect={condition => { if (sex === 'Male' && condition.name.toLowerCase() === 'pregnancy') return; setSelectedConditions(current => current.includes(condition.name) ? current : [...current, condition.name]); }} /></div>{selectedConditions.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{selectedConditions.map(condition => <button key={condition} type="button" onClick={() => setSelectedConditions(current => current.filter(item => item !== condition))} className="rounded-full border border-primary px-2 py-1 text-xs">{condition} ×</button>)}</div>}</div><div className="text-sm">Current medications<input value={currentMedicines} onChange={e => setCurrentMedicines(e.target.value)} placeholder="Optional, comma-separated" className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"/><input type="search" value={medicineSearch} onChange={event => setMedicineSearch(event.target.value)} placeholder="Search generic medicine names…" aria-label="Search medicines" className="mt-2 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm"/>{medicineSearch.trim().length > 1 && <div className="mt-1 max-h-36 overflow-y-auto rounded border border-border">{MEDICINE_CATALOG.filter(medicine => medicine.toLowerCase().includes(medicineSearch.trim().toLowerCase())).slice(0, 12).map(medicine => <button key={medicine} type="button" onClick={() => { setSelectedMedicines(current => current.includes(medicine) ? current : [...current, medicine]); setMedicineSearch(''); }} className="block min-h-9 w-full px-2 text-left text-xs hover:bg-surface-muted">{medicine}</button>)}</div>}{selectedMedicines.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{selectedMedicines.map(medicine => <button key={medicine} type="button" onClick={() => setSelectedMedicines(current => current.filter(item => item !== medicine))} className="rounded-full border border-primary px-2 py-1 text-xs">{medicine} ×</button>)}</div>}</div></div>
        <div>
          <button type="button" aria-expanded={showVitals} onClick={() => setShowVitals(value => !value)} className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{showVitals ? 'Hide vitals' : 'Add vitals'} <span className="text-text-muted">(V)</span></button>
          {showVitals && <fieldset className="mt-2"><legend className="mb-1 text-sm font-medium">Optional vitals</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{([['heartRate','HR'],['bloodPressureSys','SBP'],['bloodPressureDia','DBP'],['spO2','SpO₂'],['temperatureC','Temp °C']] as const).map(([key,label]) => <label key={key} className="text-xs text-text-muted">{label}<input type="number" value={vitals[key] ?? ''} onChange={e => updateVital(key, e.target.value)} className="mt-1 min-h-10 w-full rounded border border-border bg-surface px-2 text-sm text-text" /></label>)}</div></fieldset>}
        </div>
      <div className="space-y-3 rounded-lg border border-border bg-surface-muted p-3"><p role="status" className="text-xs font-semibold">{evaluation.abstained ? 'ABSTAIN · Nurse review now' : modelStatus === 'ready' ? 'Canonical triage engine ready' : modelStatus === 'loading' ? 'Loading canonical triage engine…' : 'Model unavailable; safety fallback active'}</p><p className="text-sm font-semibold">{evaluation.abstained ? 'Cannot assess. Send to nurse now.' : `Suggested Level ${evaluation.level}`}</p><p className="text-sm">Department: <strong>{evaluation.department || 'Department: see Replay'}</strong></p>{modelStatus === 'unavailable' && <p className="text-xs text-amber-800">Offline fallback applies only Section 8 vital floors; other cases go to nurse review. Saving is disabled until the canonical model connects.{modelError && <span className="mt-1 block">Connection detail: {modelError}</span>}</p>}{evaluation.modelDecision && <p className="text-xs text-text-muted">{evaluation.modelDecision.name} advisory output · emergency score {(evaluation.modelDecision.emergencyScore * 100).toFixed(1)}%.</p>}<TriageEvidence redFlags={evaluation.redFlags} confidence={evaluation.modelDecision?.confidence} /><div className="space-y-1">{evaluation.reasons.slice(0, 4).map((reason, index) => <p key={`${index}-${reason}`} className="text-xs text-text-muted">• {reason}</p>)}</div><p className="text-xs text-text-muted">Decision support only. A clinician decides.</p></div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end"><button type="submit" disabled={modelStatus !== 'ready' && !evaluation.abstained} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Accept and add to queue</button></div>
      </form>
    </div>
  </div>;
};
