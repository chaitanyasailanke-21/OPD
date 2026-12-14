import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { runTriagePipeline, type RawVitalInputs } from '../../services/triageEngine';
import { useHospital } from '../../context/HospitalContext';
import { cleanVitals as cleanSection8Vitals, evaluateSection8, shouldAbstain } from '../../triage/section8';

interface Props { onClose: () => void }

export const QuickTriageDialog: React.FC<Props> = ({ onClose }) => {
  const navigate = useNavigate();
  const { submitNewTriageCase } = useHospital();
  const dialog = useRef<HTMLDivElement>(null);
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'Male' | 'Female' | 'Other'>('Other');
  const [complaint, setComplaint] = useState('');
  const [showVitals, setShowVitals] = useState(false);
  const [vitals, setVitals] = useState<RawVitalInputs>({ heartRate: '', bloodPressureSys: '', bloodPressureDia: '', spO2: '', respiratoryRate: '', temperatureC: '', gcs: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 250);
    dialog.current?.querySelector<HTMLElement>('input')?.focus();
    return () => window.clearInterval(id);
  }, [startedAt]);

  const evaluation = useMemo(() => {
    const ageYears = Math.max(0, Number(age) || 0);
    const base = runTriagePipeline({ age: ageYears, sex, vitals, complaintText: complaint });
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
    const section8 = evaluateSection8(cleaned, ageYears, false, respiratoryDistress);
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
  }, [age, sex, vitals, complaint]);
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
    if (!complaint.trim()) { setError('Enter a complaint to calculate triage.'); return; }
    try { await submitNewTriageCase({ name: name.trim(), age: Math.max(0, Number(age) || 0), gender: sex, department: evaluation.suggestedDepartment, chiefComplaint: complaint.trim(), vitals: {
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
      <form onSubmit={accept} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Name<input autoComplete="off" value={name} onChange={e => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Age in years<input type="number" min="0" max="120" value={age} onChange={e => setAge(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3" /></label><label className="text-sm">Sex<select value={sex} onChange={e => setSex(e.target.value as typeof sex)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3"><option>Other</option><option>Female</option><option>Male</option></select></label></div>
        <label className="block text-sm">Complaint<textarea value={complaint} onChange={e => setComplaint(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2" /></label>
        <div>
          <button type="button" aria-expanded={showVitals} onClick={() => setShowVitals(value => !value)} className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{showVitals ? 'Hide vitals' : 'Add vitals'} <span className="text-text-muted">(V)</span></button>
          {showVitals && <fieldset className="mt-2"><legend className="mb-1 text-sm font-medium">Optional vitals</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{([['heartRate','HR'],['bloodPressureSys','SBP'],['bloodPressureDia','DBP'],['spO2','SpO₂'],['temperatureC','Temp °C']] as const).map(([key,label]) => <label key={key} className="text-xs text-text-muted">{label}<input type="number" value={vitals[key] ?? ''} onChange={e => updateVital(key, e.target.value)} className="mt-1 min-h-10 w-full rounded border border-border bg-surface px-2 text-sm text-text" /></label>)}</div></fieldset>}
        </div>
        <div className="rounded-lg border border-border bg-surface-muted p-3"><p className="text-sm font-semibold">{evaluation.abstained ? 'Cannot assess. Send to nurse now.' : `Suggested Level ${evaluation.recommendedPriority}`}</p><p className="mt-1 text-xs text-text-muted">{evaluation.plainReasons.slice(0, 2).join(' ') || 'Enter a complaint to see the decision support result.'}</p><p className="mt-1 text-xs text-text-muted">Decision support only. A clinician decides.</p></div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end"><button type="submit" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white">Accept and add to queue</button></div>
      </form>
    </div>
  </div>;
};
