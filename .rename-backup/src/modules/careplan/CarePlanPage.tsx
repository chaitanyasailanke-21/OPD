/**
 * CarePlanPage.tsx — /app/careplan
 * P14: Care plan generator with template verification and fridge sheet.
 * Who sees it: Doctor (source form), Patient (plan view + fridge sheet)
 *
 * Safety principle: faithfulness over fluency.
 * Template plan is always correct. AI rewriting is optional + verified.
 */
import React, { useState, useEffect } from 'react';
import { Plus, Trash2, CheckCircle2, AlertTriangle, Volume2, Printer, Download } from 'lucide-react';
import { buildTemplatePlan, verifyPlan, readabilityGrade } from './carePlanEngine';
import type { DischargeSummary, Medicine, FollowUp } from './types';

// ── Print styles ──────────────────────────────────────────────────────────────
const PRINT_STYLE = `
@media print {
  .no-print { display: none !important; }
  .print-only { display: block !important; }
  body { font-size: 14pt; }
  .fridge-sheet { width: 210mm; min-height: 297mm; padding: 20mm; font-size: 14pt; }
  .fridge-sheet h2 { font-size: 20pt; margin-bottom: 8mm; }
  .warning-box { border: 3px solid #B91C1C; padding: 5mm; page-break-inside: avoid; font-size: 16pt; }
  .medicine-table th, .medicine-table td { font-size: 14pt; padding: 3mm 5mm; }
}
`;

// ── Chip input ────────────────────────────────────────────────────────────────
function ChipInput({ id, label, chips, onAdd, onRemove }: {
  id: string; label: string; chips: string[];
  onAdd: (v: string) => void; onRemove: (i: number) => void;
}) {
  const [text, setText] = useState('');
  function add() {
    if (text.trim()) { onAdd(text.trim()); setText(''); }
  }
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#12263F] mb-1">{label}</label>
      <div className="flex gap-2 mb-2">
        <input
          id={id} type="text" value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="Type and press Enter"
          className="flex-1 min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] placeholder:text-[#5B6B7F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5] text-sm"
        />
        <button type="button" onClick={add} className="min-h-[44px] px-4 bg-[#0B5FA5] text-white rounded-lg text-sm hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">Add</button>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chips.map((chip, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F7F9FC] border border-[#CBD5E1] rounded-full text-sm text-[#12263F]">
              {chip}
              <button onClick={() => onRemove(i)} className="text-[#5B6B7F] hover:text-red-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0B5FA5] rounded-full" aria-label={`Remove ${chip}`}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Empty medicine ────────────────────────────────────────────────────────────
function emptyMed(): Medicine {
  return { name: '', dose: '', form: 'tablet', frequency: 'once daily', timing: ['morning'], duration: '7 days', withFood: 'either' };
}

// ── Main component ────────────────────────────────────────────────────────────
export function CarePlanPage() {
  useEffect(() => { document.title = 'Care Plan — Arundhathi Hospital'; }, []);

  const [activeTab, setActiveTab] = useState<'source' | 'plan' | 'fridge'>('source');
  const [language, setLanguage] = useState<'en' | 'te'>('en');

  // Source form state
  const [patientName, setPatientName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [medicines, setMedicines] = useState<Medicine[]>([emptyMed()]);
  const [warningSigns, setWarningSigns] = useState<string[]>([]);
  const [diet, setDiet] = useState<string[]>([]);
  const [activity, setActivity] = useState<string[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);

  // Plan state
  const [plan, setPlan] = useState('');
  const [verified, setVerified] = useState(false);
  const [verificationIssues, setVerificationIssues] = useState<string[]>([]);
  const [readability, setReadability] = useState<number | null>(null);

  function buildSource(): DischargeSummary {
    return { patientName, date, medicines: medicines.filter(m => m.name.trim()), warningSigns, diet, activity, followUps };
  }

  function handleGenerate() {
    const source = buildSource();
    const text = buildTemplatePlan(source);
    const verResult = verifyPlan(source, text);
    const grade = readabilityGrade(text);
    setPlan(text);
    setVerified(verResult.ok);
    setVerificationIssues([...verResult.missing, ...verResult.altered, ...verResult.invented]);
    setReadability(grade);
    setActiveTab('plan');
  }

  function updateMed(i: number, field: keyof Medicine, value: Medicine[keyof Medicine]) {
    setMedicines(prev => prev.map((m, idx) => idx === i ? { ...m, [field]: value } : m));
  }

  function toggleTiming(i: number, slot: string) {
    const med = medicines[i];
    const timing = med.timing.includes(slot as Medicine['timing'][number])
      ? med.timing.filter(t => t !== slot)
      : [...med.timing, slot as Medicine['timing'][number]];
    updateMed(i, 'timing', timing);
  }

  const SLOTS: Medicine['timing'] = ['morning', 'afternoon', 'evening', 'night'];

  function readAloud() {
    if (!window.speechSynthesis) { alert('Speech is not supported on this device.'); return; }
    const u = new SpeechSynthesisUtterance(plan.replace(/[#|*`]/g, ''));
    u.lang = language === 'te' ? 'te-IN' : 'en-IN';
    if (language === 'te') {
      const voices = window.speechSynthesis.getVoices();
      const teVoice = voices.find(v => v.lang.startsWith('te'));
      if (!teVoice) { alert('Telugu voice not available on this device.'); return; }
      u.voice = teVoice;
    }
    window.speechSynthesis.speak(u);
  }

  return (
    <main id="main-content" className="max-w-4xl mx-auto px-4 py-8">
      <style>{PRINT_STYLE}</style>

      <h1 className="text-[28px] font-semibold text-[#12263F] mb-6">Care Plan Generator</h1>

      {/* Tabs */}
      <div className="flex border-b border-[#CBD5E1] mb-8 no-print" role="tablist">
        {(['source', 'plan', 'fridge'] as const).map(t => (
          <button key={t} role="tab" aria-selected={activeTab === t} onClick={() => setActiveTab(t)}
            className={`min-h-[44px] px-5 text-sm font-medium border-b-2 transition-colors capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${activeTab === t ? 'border-[#0B5FA5] text-[#0B5FA5]' : 'border-transparent text-[#5B6B7F] hover:text-[#12263F]'}`}>
            {t === 'fridge' ? 'Fridge sheet' : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* ── SOURCE TAB ──────────────────────────────────────────────── */}
      {activeTab === 'source' && (
        <div className="space-y-8">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pt-name" className="block text-sm font-medium text-[#12263F] mb-1">Patient name</label>
              <input id="pt-name" type="text" value={patientName} onChange={e => setPatientName(e.target.value)} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
            </div>
            <div>
              <label htmlFor="pt-date" className="block text-sm font-medium text-[#12263F] mb-1">Discharge date</label>
              <input id="pt-date" type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-4 text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
            </div>
          </div>

          {/* Medicines */}
          <div>
            <h2 className="text-[20px] font-semibold text-[#12263F] mb-4">Medicines</h2>
            <div className="space-y-4">
              {medicines.map((med, i) => (
                <div key={i} className="border border-[#CBD5E1] rounded-lg bg-white p-4 space-y-3">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`med-name-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Name *</label>
                      <input id={`med-name-${i}`} type="text" value={med.name} onChange={e => updateMed(i, 'name', e.target.value)} placeholder="e.g. Paracetamol" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
                    </div>
                    <div>
                      <label htmlFor={`med-dose-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Dose *</label>
                      <input id={`med-dose-${i}`} type="text" value={med.dose} onChange={e => updateMed(i, 'dose', e.target.value)} placeholder="e.g. 500 mg" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
                    </div>
                    <div>
                      <label htmlFor={`med-dur-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Duration</label>
                      <input id={`med-dur-${i}`} type="text" value={med.duration} onChange={e => updateMed(i, 'duration', e.target.value)} placeholder="e.g. 7 days" className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`med-form-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Form</label>
                      <select id={`med-form-${i}`} value={med.form} onChange={e => updateMed(i, 'form', e.target.value as Medicine['form'])} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]">
                        <option value="tablet">Tablet</option><option value="capsule">Capsule</option>
                        <option value="syrup">Syrup</option><option value="injection">Injection</option><option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`med-freq-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Frequency</label>
                      <select id={`med-freq-${i}`} value={med.frequency} onChange={e => updateMed(i, 'frequency', e.target.value as Medicine['frequency'])} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]">
                        <option value="once daily">Once daily</option><option value="twice daily">Twice daily</option>
                        <option value="three times daily">Three times daily</option><option value="four times daily">Four times daily</option><option value="as needed">As needed</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`med-food-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">With food</label>
                      <select id={`med-food-${i}`} value={med.withFood} onChange={e => updateMed(i, 'withFood', e.target.value as Medicine['withFood'])} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]">
                        <option value="with">After food</option><option value="without">Before food</option><option value="either">Either</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-[#5B6B7F] mb-2">Timing</span>
                    <div className="flex gap-3 flex-wrap">
                      {SLOTS.map(slot => (
                        <label key={slot} className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" checked={med.timing.includes(slot)} onChange={() => toggleTiming(i, slot)} className="w-4 h-4" />
                          <span className="text-sm capitalize">{slot}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  {medicines.length > 1 && (
                    <button onClick={() => setMedicines(prev => prev.filter((_, idx) => idx !== i))} className="text-sm text-red-600 hover:underline flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 rounded">
                      <Trash2 className="w-4 h-4" aria-hidden="true" /> Remove medicine
                    </button>
                  )}
                </div>
              ))}
              <button onClick={() => setMedicines(prev => [...prev, emptyMed()])} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
                <Plus className="w-4 h-4" aria-hidden="true" /> Add medicine
              </button>
            </div>
          </div>

          <ChipInput id="warning-signs" label="Warning signs (go to hospital immediately if...)" chips={warningSigns} onAdd={v => setWarningSigns(p => [...p, v])} onRemove={i => setWarningSigns(p => p.filter((_, idx) => idx !== i))} />
          <ChipInput id="diet-chips" label="Diet instructions" chips={diet} onAdd={v => setDiet(p => [...p, v])} onRemove={i => setDiet(p => p.filter((_, idx) => idx !== i))} />
          <ChipInput id="activity-chips" label="Activity instructions" chips={activity} onAdd={v => setActivity(p => [...p, v])} onRemove={i => setActivity(p => p.filter((_, idx) => idx !== i))} />

          {/* Follow-ups */}
          <div>
            <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">Follow-up visits</h2>
            <div className="space-y-3">
              {followUps.map((fu, i) => (
                <div key={i} className="grid sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label htmlFor={`fu-date-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Date</label>
                    <input id={`fu-date-${i}`} type="date" value={fu.date} onChange={e => setFollowUps(p => p.map((f, idx) => idx === i ? { ...f, date: e.target.value } : f))} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
                  </div>
                  <div>
                    <label htmlFor={`fu-dept-${i}`} className="block text-xs font-medium text-[#5B6B7F] mb-1">Department</label>
                    <input id={`fu-dept-${i}`} type="text" value={fu.department} onChange={e => setFollowUps(p => p.map((f, idx) => idx === i ? { ...f, department: e.target.value } : f))} className="w-full min-h-[44px] border border-[#CBD5E1] rounded-lg px-3 text-sm text-[#12263F] focus:outline-none focus:ring-2 focus:ring-[#0B5FA5]" />
                  </div>
                  <button onClick={() => setFollowUps(p => p.filter((_, idx) => idx !== i))} className="min-h-[44px] px-4 text-sm text-red-600 border border-red-300 rounded-lg hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400">Remove</button>
                </div>
              ))}
              <button onClick={() => setFollowUps(p => [...p, { date: '', department: '', reason: '' }])} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
                <Plus className="w-4 h-4" aria-hidden="true" /> Add follow-up
              </button>
            </div>
          </div>

          <button onClick={handleGenerate} className="min-h-[44px] px-8 bg-[#0B5FA5] text-white rounded-lg hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] font-medium">
            Generate care plan
          </button>

          <p className="text-sm text-[#5B6B7F] border-t border-[#CBD5E1] pt-4">Decision support only. A clinician decides.</p>
        </div>
      )}

      {/* ── PLAN TAB ─────────────────────────────────────────────────── */}
      {activeTab === 'plan' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-3 items-center no-print">
            {/* Language toggle */}
            <div className="flex border border-[#CBD5E1] rounded-lg overflow-hidden">
              <button onClick={() => setLanguage('en')} className={`min-h-[44px] px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${language === 'en' ? 'bg-[#0B5FA5] text-white' : 'text-[#12263F] hover:bg-[#F7F9FC]'}`}>English</button>
              <button onClick={() => setLanguage('te')} className={`min-h-[44px] px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5] ${language === 'te' ? 'bg-[#0B5FA5] text-white' : 'text-[#12263F] hover:bg-[#F7F9FC]'}`}>తెలుగు</button>
            </div>

            {/* Read aloud */}
            <button onClick={readAloud} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
              <Volume2 className="w-4 h-4" aria-hidden="true" /> Read aloud
            </button>
          </div>

          {/* Verification banner */}
          {plan && (
            <div className={`flex items-start gap-3 border rounded-lg p-4 ${verified ? 'border-green-300 bg-green-50' : 'border-red-300 bg-red-50'}`} role="status">
              {verified
                ? <CheckCircle2 className="w-5 h-5 text-green-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                : <AlertTriangle className="w-5 h-5 text-red-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
              }
              <div>
                <p className={`font-semibold text-sm ${verified ? 'text-green-900' : 'text-red-900'}`}>
                  {verified ? '✓ Verified against doctor\'s summary' : '⚠ Mismatch found — showing safe template version'}
                </p>
                {!verified && verificationIssues.length > 0 && (
                  <ul className="mt-1 text-xs text-red-800 list-disc pl-4 space-y-0.5">
                    {verificationIssues.map((issue, i) => <li key={i}>{issue}</li>)}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Readability badge */}
          {readability !== null && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#CBD5E1] rounded-full bg-[#F7F9FC] text-sm text-[#5B6B7F]">
              Reading level: approximately Class {readability}
            </div>
          )}

          {/* Plan content */}
          {plan ? (
            <div className={`space-y-6 ${language === 'te' ? 'telugu-text' : ''}`}>
              {/* My medicines */}
              <section>
                <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">My Medicines</h2>
                {buildSource().medicines.length === 0 ? (
                  <p className="text-[#5B6B7F] text-sm">No medicines prescribed.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="medicine-table w-full text-sm border border-[#CBD5E1] rounded-lg bg-white">
                      <thead className="bg-[#F7F9FC]">
                        <tr>{['Medicine', 'Morning', 'Afternoon', 'Evening', 'Night', 'How to take'].map(h => <th key={h} className="text-left px-4 py-2 font-semibold text-[#12263F]">{h}</th>)}</tr>
                      </thead>
                      <tbody className="divide-y divide-[#CBD5E1]">
                        {buildSource().medicines.filter(m => m.name).map((med, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2 font-medium text-[#12263F]">{med.name} {med.dose}</td>
                            {SLOTS.map(s => <td key={s} className="px-4 py-2 text-center">{med.timing.includes(s) ? '✓' : ''}</td>)}
                            <td className="px-4 py-2 text-[#5B6B7F]">{med.withFood === 'with' ? 'After food' : med.withFood === 'without' ? 'Before food' : 'Anytime'} · {med.duration}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Warning signs */}
              {warningSigns.length > 0 && (
                <section>
                  <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">Go to hospital immediately if</h2>
                  <div className="warning-box border-2 border-red-500 rounded-lg p-4 bg-red-50">
                    <ul className="space-y-1">
                      {warningSigns.map((w, i) => <li key={i} className="text-red-900 font-medium flex items-start gap-2"><span className="text-red-600 mt-0.5">⚠</span>{w}</li>)}
                    </ul>
                  </div>
                </section>
              )}

              {/* Diet & activity */}
              {(diet.length > 0 || activity.length > 0) && (
                <section>
                  <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">What to eat and do</h2>
                  {diet.length > 0 && (<><p className="font-semibold text-[#12263F] mb-1">Diet:</p><ul className="list-disc pl-5 space-y-0.5 text-[#12263F]">{diet.map((d, i) => <li key={i}>{d}</li>)}</ul></>)}
                  {activity.length > 0 && (<><p className="font-semibold text-[#12263F] mb-1 mt-3">Activity:</p><ul className="list-disc pl-5 space-y-0.5 text-[#12263F]">{activity.map((a, i) => <li key={i}>{a}</li>)}</ul></>)}
                </section>
              )}

              {/* Follow-ups */}
              {followUps.length > 0 && (
                <section>
                  <h2 className="text-[20px] font-semibold text-[#12263F] mb-3">My follow-up visits</h2>
                  <table className="w-full text-sm border border-[#CBD5E1] rounded-lg bg-white">
                    <thead className="bg-[#F7F9FC]"><tr>{['Date', 'Department', 'Notes'].map(h => <th key={h} className="text-left px-4 py-2 font-semibold text-[#12263F]">{h}</th>)}</tr></thead>
                    <tbody className="divide-y divide-[#CBD5E1]">
                      {followUps.map((f, i) => (
                        <tr key={i}><td className="px-4 py-2 text-[#12263F]">{f.date}</td><td className="px-4 py-2 text-[#12263F]">{f.department}</td><td className="px-4 py-2 text-[#5B6B7F]">{f.reason}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </div>
          ) : (
            <div className="border border-[#CBD5E1] rounded-lg p-8 text-center bg-[#F7F9FC]">
              <p className="text-[#5B6B7F]">Fill in the Source tab and click "Generate care plan" to see the plan.</p>
            </div>
          )}

          <p className="text-sm text-[#5B6B7F] border-t border-[#CBD5E1] pt-4 no-print">Decision support only. A clinician decides.</p>
        </div>
      )}

      {/* ── FRIDGE SHEET TAB ───────────────────────────────────────── */}
      {activeTab === 'fridge' && (
        <div>
          {/* Buttons — hidden on print */}
          <div className="flex gap-3 mb-6 no-print">
            <button onClick={() => window.print()} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
              <Printer className="w-4 h-4" aria-hidden="true" /> Print
            </button>
            <button onClick={() => { window.print(); }} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
              <Download className="w-4 h-4" aria-hidden="true" /> Download PDF <span className="text-xs text-[#5B6B7F]">(Print → Save as PDF)</span>
            </button>
            <button onClick={readAloud} className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-[#CBD5E1] rounded-lg text-sm text-[#12263F] hover:bg-[#F7F9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FA5]">
              <Volume2 className="w-4 h-4" aria-hidden="true" /> Read aloud
            </button>
          </div>

          {/* Fridge sheet content */}
          <div className="fridge-sheet border border-[#CBD5E1] rounded-lg bg-white p-8 space-y-8">
            <div>
              <h1 className="text-3xl font-bold text-[#12263F]">{patientName || 'Patient'} — Care Plan</h1>
              <p className="text-lg text-[#5B6B7F] mt-1">Prepared: {date}</p>
              <p className="text-sm text-[#5B6B7F]">Hospital phone: [To be confirmed]</p>
            </div>

            {/* Medicine timetable */}
            {buildSource().medicines.filter(m => m.name).length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-[#12263F] mb-4">My Medicines</h2>
                <table className="medicine-table w-full text-base border border-[#CBD5E1]">
                  <thead className="bg-[#F7F9FC]">
                    <tr>{['Medicine', 'Morning', 'Afternoon', 'Evening', 'Night', 'How'].map(h => <th key={h} className="text-left px-4 py-3 font-bold text-[#12263F] text-lg">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-[#CBD5E1]">
                    {buildSource().medicines.filter(m => m.name).map((med, i) => (
                      <tr key={i}>
                        <td className="px-4 py-3 font-bold text-[#12263F] text-lg">{med.name} {med.dose}</td>
                        {SLOTS.map(s => <td key={s} className="px-4 py-3 text-center text-xl font-bold">{med.timing.includes(s) ? '✓' : '—'}</td>)}
                        <td className="px-4 py-3 text-[#5B6B7F] text-base">{med.withFood === 'with' ? 'After food' : med.withFood === 'without' ? 'Before food' : 'Anytime'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Warning signs */}
            {warningSigns.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-[#12263F] mb-3">🚨 Go to hospital immediately if:</h2>
                <div className="warning-box border-4 border-red-600 rounded-xl p-6 bg-red-50">
                  <ul className="space-y-2">
                    {warningSigns.map((w, i) => <li key={i} className="text-red-900 font-bold text-xl flex items-start gap-3"><span className="text-red-600 text-2xl">⚠</span>{w}</li>)}
                  </ul>
                </div>
              </div>
            )}

            {/* Follow-up visits */}
            {followUps.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-[#12263F] mb-3">My Follow-up Visits</h2>
                <ul className="space-y-2">
                  {followUps.map((f, i) => (
                    <li key={i} className="text-xl text-[#12263F] font-semibold flex items-center gap-3">
                      <span className="text-[#0B5FA5]">📅</span> {f.date} — {f.department}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-base text-[#5B6B7F] border-t border-[#CBD5E1] pt-4">Decision support only. A clinician decides. This plan is based on information entered by your doctor.</p>
          </div>
        </div>
      )}
    </main>
  );
}
