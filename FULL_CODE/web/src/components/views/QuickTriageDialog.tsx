import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { runTriagePipeline, type RawVitalInputs } from '../../services/triageEngine';
import { useHospital } from '../../context/HospitalContext';
import { cleanVitals as cleanSection8Vitals, evaluateSection8, shouldAbstain } from '../../triage/section8';
import { createArrivalTimestamp, createVisitCode } from '../../triage/visitIdentity';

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
  const [arrivalMode, setArrivalMode] = useState<'walk_in' | 'family' | 'ambulance' | ''>('');
  const [complaint, setComplaint] = useState('');
  const [knownConditions, setKnownConditions] = useState('');
  const [currentMedicines, setCurrentMedicines] = useState('');
  const [visitCode] = useState(createVisitCode);
  const [arrivalTimestamp, setArrivalTimestamp] = useState(createArrivalTimestamp);
  const [showVitals, setShowVitals] = useState(false);
  const [vitals, setVitals] = useState<RawVitalInputs>({ heartRate: '', bloodPressureSys: '', bloodPressureDia: '', spO2: '', respiratoryRate: '', temperatureC: '', gcs: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 250);
    const clock = window.setInterval(() => setArrivalTimestamp(createArrivalTimestamp()), 1000);
    dialog.current?.querySelector<HTMLElement>('input')?.focus();
    return () => { window.clearInterval(id); window.clearInterval(clock); };
  }, [startedAt]);

  const evaluation = useMemo(() => {
    const ageYears = Math.max(0, Number(age) || 0);
    const months = ageYears < 2 ? Math.max(0, Math.min(23, Number(ageMonths) || 0)) : 0;
    const assessedAge = ageYears < 2 ? ageYears + months / 12 : ageYears;
    const conditions = knownConditions.split(',').map(value => value.trim()).filter(Boolean);
    const medicines = currentMedicines.split(',').map(value => value.trim()).filter(Boolean);
    const base = runTriagePipeline({ age: assessedAge, sex, vitals, complaintText: complaint, knownConditions: conditions, currentMedicines: medicines });
    const toNumber = (value: string | number | null | undefined) => {
      if (value == null || value === '') return undefined;
      const number = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(number) ? number : undefined;
    };
    const cleaned = cleanSection8Vitals({
      sbp: toNumber(vitals.bloodPressureSys), dbp: toNumber(vitals.bloodPressureDia),
      hr: toNumber(vitals.heartRate), tempC: toNumber(vitals.temperatureC), spo2: toNumber(vitals.spO2),
    });
    const respiratoryDistress = /shortness of breath|difficulty breathing|breathless|cannot breathe|saans nahi/i.test(complaint);
    const section8 = evaluateSection8(cleaned, assessedAge, pregnancy === 'yes' || conditions.some(value => /pregnan/i.test(value)), respiratoryDistress);
    const abstained = base.abstained || shouldAbstain(complaint, cleaned.nUsable, /^(\?|unknown|not sure|unclear)$/i.test(complaint.trim()));
    const recommendedPriority = section8.levelFloor === null
      ? base.recommendedPriority
      : Math.min(section8.levelFloor, base.recommendedPriority) as typeof base.recommendedPriority;
    return {
      ...base,
      recommendedPriority,
      priorityLabel: `Level ${recommendedPriority}`,
      suggestedDepartment: recommendedPriority <= 2 ? 'Emergency' as const : base.suggestedDepartment,
      ruleBasedPriority: section8.levelFloor,
      criticalRuleFired: section8.levelFloor === 1,
      abstained,
      abstentionHeadline: abstained ? 'Cannot assess. Send to nurse now.' : base.abstentionHeadline,
      plainReasons: [
        ...base.plainReasons.filter(reason => !/\bR(?:0[1-9]|1[0-3])[a-z]?\b/i.test(reason)),
        ...section8.ruleIds.map(rule => `Primer Section 8 rule ${rule} set a Level ${section8.levelFloor} floor.`),
      ],
      warnings: [...new Set([...base.warnings, ...cleaned.warnings])],
    };
  }, [age, ageMonths, sex, pregnancy, vitals, complaint, knownConditions, currentMedicines]);
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
    const target = event.target as HTMLElement;
    const onEditableField = target.matches('input, textarea, select, [contenteditable="true"]');
    if (!event.ctrlKey && !event.altKey && !event.metaKey && !onEditableField) {
      if (event.key.toLowerCase() === 'v') { event.preventDefault(); setShowVitals(value => !value); return; }
      if (['m', 'f', 'o'].includes(event.key.toLowerCase())) {
        setSex(event.key.toLowerCase() === 'm' ? 'Male' : event.key.toLowerCase() === 'f' ? 'Female' : 'Other');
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
    if (age.trim() === '') { setError('Enter age in completed years. Enter 0 for an infant.'); return; }
    if (Number(age) < 2 && ageMonths.trim() === '') { setError('Enter completed months for a child under 2 years.'); return; }
    if (!arrivalMode) { setError('Select how the patient arrived.'); return; }
    try { await submitNewTriageCase({ name: name.trim(), age: Math.max(0, Number(age) || 0), ageMonths: Number(age) < 2 && ageMonths !== '' ? Math.max(0, Math.min(23, Number(ageMonths))) : null, gender: sex, pregnant: pregnancy, arrivalMode, arrivalTimestamp, visitCode, department: evaluation.suggestedDepartment, chiefComplaint: complaint.trim(), knownConditions: knownConditions.split(',').map(value => value.trim()).filter(Boolean), currentMedicines: currentMedicines.split(',').map(value => value.trim()).filter(Boolean), vitals: {
      heartRate: Number(vitals.heartRate) || 0, bloodPressureSys: Number(vitals.bloodPressureSys) || 0, bloodPressureDia: Number(vitals.bloodPressureDia) || 0,
      spO2: Number(vitals.spO2) || 0, respiratoryRate: Number(vitals.respiratoryRate) || 0, temperatureC: Number(vitals.temperatureC) || 0, gcs: Number(vitals.gcs) || 0,
    }, fullEvaluation: evaluation }); } catch { setError('Could not save this visit. Check your staff session and connection.'); return; }
    onClose();
    navigate('/staff/queues');
  };
  const updateVital = (key: keyof RawVitalInputs, value: string) => setVitals(current => ({ ...current, [key]: value }));

  return <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/50 p-4" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="quick-triage-title" onKeyDown={onKeyDown} className="my-auto w-full max-w-2xl rounded-lg border border-border bg-surface p-5 text-text shadow-xl">
      <div className="mb-4 flex items-center justify-between gap-3"><div><h2 id="quick-triage-title" className="text-lg font-semibold">Quick triage</h2><p className="text-xs text-text-muted">Elapsed {elapsed}s · M/F/O selects sex · V opens vitals · Esc closes</p></div><button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-border px-3 text-sm">Close</button></div>
      <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface-muted p-3 text-xs"><span>Visit ID<br/><strong className="font-mono text-sm">{visitCode}</strong></span><span>Arrival time<br/><strong className="text-sm">{new Date(arrivalTimestamp).toLocaleString()}</strong></span></div>
      <form onSubmit={accept} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Name<input autoComplete="off" value={name} onChange={e => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Age in completed years<input type="number" min="0" max="120" step="1" value={age} onChange={e => setAge(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Sex<select value={sex} onChange={e => setSex(e.target.value as typeof sex)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option>Other</option><option>Female</option><option>Male</option></select></label></div>
        {Number(age) < 2 && <label className="block text-sm">Age in completed months (under 2 years)<input type="number" min="0" max="23" step="1" value={ageMonths} onChange={e => setAgeMonths(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label>}
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Pregnant?<select value={pregnancy} onChange={e => setPregnancy(e.target.value as typeof pregnancy)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option value="unknown">Not known / not asked</option><option value="no">No</option><option value="yes">Yes</option></select></label><label className="text-sm">Arrival mode<select required value={arrivalMode} onChange={e => setArrivalMode(e.target.value as typeof arrivalMode)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option value="">Select arrival mode</option><option value="walk_in">Walk-in</option><option value="family">Brought by family</option><option value="ambulance">Ambulance</option></select></label></div>
        <label className="block text-sm">Complaint<textarea value={complaint} onChange={e => setComplaint(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Known conditions<input value={knownConditions} onChange={e => setKnownConditions(e.target.value)} placeholder="Optional, comma-separated" className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Current medications<input value={currentMedicines} onChange={e => setCurrentMedicines(e.target.value)} placeholder="Optional, comma-separated" className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label></div>
        <div>
          <button type="button" aria-expanded={showVitals} onClick={() => setShowVitals(value => !value)} className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{showVitals ? 'Hide vitals' : 'Add vitals'} <span className="text-text-muted">(V)</span></button>
          {showVitals && <fieldset className="mt-2"><legend className="mb-1 text-sm font-medium">Optional vitals</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{([['heartRate','HR'],['bloodPressureSys','SBP'],['bloodPressureDia','DBP'],['spO2','SpO₂'],['temperatureC','Temp °C']] as const).map(([key,label]) => <label key={key} className="text-xs text-text-muted">{label}<input type="number" value={vitals[key] ?? ''} onChange={e => updateVital(key, e.target.value)} className="mt-1 min-h-10 w-full rounded border border-border bg-surface px-2 text-sm text-text" /></label>)}</div></fieldset>}
        </div>
        <div className="rounded-lg border border-border bg-surface-muted p-3"><p className="text-sm font-semibold">{evaluation.abstained ? 'Cannot assess. Send to nurse now.' : `Suggested Level ${evaluation.recommendedPriority}`}</p><p className="mt-1 text-sm">Department: <strong>{evaluation.suggestedDepartment}</strong></p><p className="mt-1 text-xs text-text-muted">Related red flags: {evaluation.redFlags.length ? evaluation.redFlags.join(', ') : 'None detected'}</p><p className="mt-1 text-xs text-text-muted">{evaluation.plainReasons.slice(0, 2).join(' ') || 'A blank or unclear complaint will be sent for nurse assessment.'}</p><p className="mt-1 text-xs text-text-muted">Decision support only. A clinician decides.</p></div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end"><button type="submit" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white">Accept and add to queue</button></div>
      </form>
    </div>
  </div>;
};
