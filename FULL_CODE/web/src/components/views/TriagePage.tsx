import React, { useEffect, useMemo, useState } from 'react';
import {
  Stethoscope,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Clock,
  CheckCircle2,
  Building2,
  Flag,
  FileText,
  Pill,
  HeartPulse,
  Thermometer,
  RefreshCw,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import {
  FullTriageEvaluation,
  RawVitalInputs,
  runTriagePipeline,
  SYMPTOM_LEXICON,
  SymptomTagId,
} from '../../services/triageEngine';
import { fetchGeminiExtraSymptomTags } from '../../services/triageApi';
import { AcuityPriority, Patient, VitalSigns } from '../../types';
import { PriorityBadge, TRIAGE_LEVEL_META } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { PageErrorAlert } from '../common/PageErrorAlert';
import { ConditionSuggestions } from '../common/ConditionSuggestions';
import { SymptomLanguageChips, SYMPTOM_LEXICON as LANGUAGE_SYMPTOMS } from '../common/SymptomLanguageChips';
import { useLanguage } from '../../context/LanguageContext';
import { ArrivingPanel } from './ArrivingPanel';
import { AmbulanceMiniMapCard } from '../common/AmbulanceMiniMapCard';
import { cleanVitals as cleanSection8Vitals, evaluateSection8, shouldAbstain } from '../../triage/section8';
import { createArrivalTimestamp, createVisitCode } from '../../triage/visitIdentity';

interface PresetCase {
  label: string;
  name: string;
  age: string;
  gender: 'Female' | 'Male' | 'Other';
  knownConditions: string[];
  currentMedicines: string[];
  chiefComplaint: string;
  vitals: Record<keyof RawVitalInputs, string>;
}

const KNOWN_CONDITION_OPTIONS = [
  'Coronary Artery Disease',
  'Atrial Fibrillation',
  'Asthma / COPD',
  'Diabetes',
  'Hypertension',
  'Chronic Kidney Disease',
  'Immunocompromised',
  'Pregnancy',
];

const MEDICINE_OPTIONS = [
  'Warfarin',
  'Apixaban',
  'Aspirin',
  'Insulin',
  'Metformin',
  'Metoprolol',
  'Prednisone',
];

const PRESET_CASES: PresetCase[] = [
  {
    label: 'DEMO — GI bleed with warfarin',
    name: 'DEMO Patient A',
    age: '76',
    gender: 'Male',
    knownConditions: ['Atrial Fibrillation', 'Chronic Kidney Disease'],
    currentMedicines: ['Warfarin'],
    chiefComplaint: 'I passed black tarry stools twice this morning and feel very dizzy',
    vitals: {
      heartRate: '96',
      bloodPressureSys: '102',
      bloodPressureDia: '66',
      spO2: '96',
      respiratoryRate: '20',
      temperatureC: '37.0',
      gcs: '15',
    },
  },
  {
    label: 'DEMO — temperature unit check',
    name: 'DEMO Patient B',
    age: '42',
    gender: 'Female',
    knownConditions: [],
    currentMedicines: [],
    chiefComplaint: 'Mild sore throat and chills since yesterday evening',
    vitals: {
      heartRate: '0',
      bloodPressureSys: '118',
      bloodPressureDia: '76',
      spO2: '0',
      respiratoryRate: '16',
      temperatureC: '96',
      gcs: '15',
    },
  },
  {
    label: 'DEMO — chest pain and low oxygen',
    name: 'DEMO Patient C',
    age: '56',
    gender: 'Male',
    knownConditions: ['Hypertension'],
    currentMedicines: ['Aspirin'],
    chiefComplaint: 'Crushing chest pain radiating to left jaw with shortness of breath for 45 minutes',
    vitals: {
      heartRate: '114',
      bloodPressureSys: '92',
      bloodPressureDia: '60',
      spO2: '89',
      respiratoryRate: '24',
      temperatureC: '36.8',
      gcs: '15',
    },
  },
  {
    label: 'DEMO — ankle injury',
    name: 'DEMO Patient D',
    age: '31',
    gender: 'Female',
    knownConditions: [],
    currentMedicines: [],
    chiefComplaint: 'Minor abrasion and ankle sprain while walking downstairs',
    vitals: {
      heartRate: '72',
      bloodPressureSys: '116',
      bloodPressureDia: '74',
      spO2: '99',
      respiratoryRate: '14',
      temperatureC: '36.6',
      gcs: '15',
    },
  },
];

function parseListItems(chips: string[], freeText: string): string[] {
  const extra = freeText
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...chips, ...extra]));
}

export const TriagePage: React.FC = () => {
  const {
    submitNewTriageCase,
    reviewTriage,
    activeRole,
    auditLogs,
    patients,
    setSelectedPatientId,
  } = useHospital();
  const { locale } = useLanguage();
  useEffect(() => {
    const id = window.setInterval(() => setArrivalTimestamp(createArrivalTimestamp()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Step 1: Nurse Intake State
  const [name, setName] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [ageMonthsInput, setAgeMonthsInput] = useState('');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Other'>('Other');
  const [pregnancy, setPregnancy] = useState<'yes' | 'no' | 'unknown'>('unknown');
  const [arrivalMode, setArrivalMode] = useState<'walk_in' | 'family' | 'ambulance' | ''>('');
  const [visitCode, setVisitCode] = useState(createVisitCode);
  const [arrivalTimestamp, setArrivalTimestamp] = useState(createArrivalTimestamp);
  const [manualDepartment, setManualDepartment] = useState<Patient['department'] | 'Auto'>('Auto');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [selectedSymptomIds, setSelectedSymptomIds] = useState<string[]>([]);
  const [catalogUrgencyFloor, setCatalogUrgencyFloor] = useState<AcuityPriority | null>(null);

  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [customConditionsText, setCustomConditionsText] = useState('');
  const [selectedMedicines, setSelectedMedicines] = useState<string[]>([]);
  const [customMedicinesText, setCustomMedicinesText] = useState('');

  // Raw vital inputs as strings so '0', empty, and '96' °C are faithfully passed to Step 2 sanitization
  const [heartRateInput, setHeartRateInput] = useState('');
  const [bpSysInput, setBpSysInput] = useState('');
  const [bpDiaInput, setBpDiaInput] = useState('');
  const [spO2Input, setSpO2Input] = useState('');
  const [respRateInput, setRespRateInput] = useState('');
  const [tempInput, setTempInput] = useState('');
  const [gcsInput, setGcsInput] = useState('');

  // Step 4: Optional Gemini tag enrichment state
  const [geminiExtraTags, setGeminiExtraTags] = useState<SymptomTagId[]>([]);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiNote, setGeminiNote] = useState<string>(
    'Local fixed symptom lexicon active. Click "Check Gemini Tags" to run optional server-side symptom enrichment.',
  );

  // Step 7: Nurse Accept / Override state (both saved with reason)
  const [decisionReason, setDecisionReason] = useState('');
  const [adminAuditReason, setAdminAuditReason] = useState('');
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [showOverridePanel, setShowOverridePanel] = useState(false);
  const [overridePriority, setOverridePriority] = useState<AcuityPriority>(2);
  const [savedRecord, setSavedRecord] = useState<{
    patientId: string;
    decision: 'Accepted' | 'Overridden';
    priority: AcuityPriority;
    department: Patient['department'];
    reason: string;
    abstained: boolean;
  } | null>(null);

  const knownConditions = useMemo(
    () => parseListItems(selectedConditions, customConditionsText),
    [selectedConditions, customConditionsText],
  );

  const currentMedicines = useMemo(
    () => parseListItems(selectedMedicines, customMedicinesText),
    [selectedMedicines, customMedicinesText],
  );

  const parsedAgeYears = useMemo(() => {
    const trimmed = ageInput.trim();
    if (!trimmed) return 0;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [ageInput]);
  const parsedAgeMonths = useMemo(() => {
    if (parsedAgeYears >= 2 || !ageMonthsInput.trim()) return null;
    const n = Number(ageMonthsInput);
    return Number.isInteger(n) && n >= 0 && n < 24 ? n : null;
  }, [ageInput, ageMonthsInput, parsedAgeYears]);
  const parsedAge = parsedAgeYears < 2 && parsedAgeMonths !== null
    ? parsedAgeYears + parsedAgeMonths / 12
    : parsedAgeYears;

  const rawVitals: RawVitalInputs = useMemo(
    () => ({
      heartRate: heartRateInput,
      bloodPressureSys: bpSysInput,
      bloodPressureDia: bpDiaInput,
      spO2: spO2Input,
      respiratoryRate: respRateInput,
      temperatureC: tempInput,
      gcs: gcsInput,
    }),
    [heartRateInput, bpSysInput, bpDiaInput, spO2Input, respRateInput, tempInput, gcsInput],
  );

  const { evalResult, evalLatencyMs } = useMemo(() => {
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const base = runTriagePipeline({
      age: parsedAge,
      sex: gender,
      vitals: rawVitals,
      complaintText: chiefComplaint,
      extraSymptoms: selectedSymptomIds.flatMap(id => {
        const entry = LANGUAGE_SYMPTOMS.find(item => item.id === id);
        return entry ? [entry.en] : [];
      }),
      knownConditions,
      currentMedicines,
      geminiExtraTags,
      geminiAvailable,
    });
    const toNumber = (value: string) => value.trim() === '' ? undefined : Number(value);
    const section8Vitals = cleanSection8Vitals({
      sbp: toNumber(bpSysInput),
      dbp: toNumber(bpDiaInput),
      hr: toNumber(heartRateInput),
      tempC: toNumber(tempInput),
      spo2: toNumber(spO2Input),
    });
    const pregnancyReported = pregnancy === 'yes' || knownConditions.some(condition => /pregnan/i.test(condition));
    const respiratoryDistress = selectedSymptomIds.includes('s02')
      || /shortness of breath|difficulty breathing|breathless|cannot breathe/i.test(chiefComplaint);
    const section8 = evaluateSection8(section8Vitals, parsedAge, pregnancyReported, respiratoryDistress);
    const modelPriority = base.modelPriority;
    const floorAdjustedPriority = section8.levelFloor === null
      ? modelPriority
      : Math.min(section8.levelFloor, modelPriority) as AcuityPriority;
    const withSection8 = {
      ...base,
      modelPriority,
      ruleBasedPriority: section8.levelFloor,
      recommendedPriority: floorAdjustedPriority,
      priorityLabel: TRIAGE_LEVEL_META[floorAdjustedPriority].label,
      criticalRuleFired: section8.levelFloor === 1,
      abstained: base.abstained || shouldAbstain(
        chiefComplaint,
        section8Vitals.nUsable,
        /^(\?|unknown|not sure|unclear)$/i.test(chiefComplaint.trim()),
      ),
      abstentionHeadline: base.abstained || shouldAbstain(
        chiefComplaint,
        section8Vitals.nUsable,
        /^(\?|unknown|not sure|unclear)$/i.test(chiefComplaint.trim()),
      ) ? 'Cannot assess. Send to nurse now.' : base.abstentionHeadline,
      plainReasons: [
        ...base.plainReasons.filter(reason => !/\bR(?:0[1-9]|1[0-3])[a-z]?\b/i.test(reason)),
        ...section8.ruleIds.map(rule => `Primer Section 8 rule ${rule} set a Level ${section8.levelFloor} floor.`),
      ],
      warnings: [...new Set([...base.warnings, ...section8Vitals.warnings])],
    };
    const res = catalogUrgencyFloor !== null && catalogUrgencyFloor < withSection8.recommendedPriority
      ? {
          ...withSection8,
          recommendedPriority: catalogUrgencyFloor,
          priorityLabel: TRIAGE_LEVEL_META[catalogUrgencyFloor].label,
          plainReasons: [...withSection8.plainReasons, `Condition reference raised the minimum urgency to Level ${catalogUrgencyFloor}.`],
        }
      : withSection8;
    const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      evalResult: res,
      evalLatencyMs: Math.max(1, Math.round(end - start)),
    };
  }, [
    parsedAge,
    pregnancy,
    gender,
    rawVitals,
    chiefComplaint,
    bpSysInput,
    bpDiaInput,
    heartRateInput,
    tempInput,
    spO2Input,
    selectedSymptomIds,
    catalogUrgencyFloor,
    knownConditions,
    currentMedicines,
    geminiExtraTags,
    geminiAvailable,
  ]);

  const effectiveDepartment: Patient['department'] = evalResult.recommendedPriority <= 2
    ? 'Emergency/Casualty' as Patient['department']
    : manualDepartment === 'Auto' ? evalResult.suggestedDepartment : manualDepartment;

  const lexiconLookup = useMemo(() => {
    const map = new Map<SymptomTagId, { label: string; redFlag: boolean }>();
    for (const entry of SYMPTOM_LEXICON) {
      map.set(entry.id, { label: entry.label, redFlag: entry.redFlag });
    }
    return map;
  }, []);

  const toggleChip = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    setList(prev => (prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]));
    setSavedRecord(null);
  };

  const toggleSymptomChip = (id: string) => {
    setSelectedSymptomIds(previous => previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id]);
    setSavedRecord(null);
  };
  const symptomLanguage = locale === 'hi' ? 'hi' : locale === 'te' ? 'te' : 'en';

  const loadPreset = (preset: PresetCase) => {
    setName(preset.name);
    setAgeInput(preset.age);
    setGender(preset.gender);
    setPregnancy(preset.gender === 'Female' && preset.knownConditions.some(condition => /pregnan/i.test(condition)) ? 'yes' : 'no');
    setAgeMonthsInput('');
    setSelectedConditions(preset.knownConditions);
    setCatalogUrgencyFloor(null);
    setCustomConditionsText('');
    setSelectedMedicines(preset.currentMedicines);
    setCustomMedicinesText('');
    setChiefComplaint(preset.chiefComplaint);
    setHeartRateInput(preset.vitals.heartRate);
    setBpSysInput(preset.vitals.bloodPressureSys);
    setBpDiaInput(preset.vitals.bloodPressureDia);
    setSpO2Input(preset.vitals.spO2);
    setRespRateInput(preset.vitals.respiratoryRate);
    setTempInput(preset.vitals.temperatureC);
    setGcsInput(preset.vitals.gcs);
    setManualDepartment('Auto');
    setGeminiExtraTags([]);
    setGeminiAvailable(false);
    setGeminiNote('Local fixed symptom lexicon active for this case.');
    setDecisionReason('');
    setDecisionError(null);
    setShowOverridePanel(false);
    setSavedRecord(null);
  };

  const handleRunGeminiTagging = async () => {
    setGeminiLoading(true);
    const res = await fetchGeminiExtraSymptomTags({
      complaintText: chiefComplaint,
      knownConditions,
      currentMedicines,
    });
    setGeminiLoading(false);
    setGeminiAvailable(res.available);
    setGeminiExtraTags(res.extraTags);
    if (res.available) {
      setGeminiNote(
        res.extraTags.length > 0
          ? `Gemini (${res.model}) added ${res.extraTags.length} tag(s) from the fixed lexicon on top of the local baseline.`
          : `Gemini (${res.model}) checked the fixed lexicon — no extra tags needed beyond the local baseline.`,
      );
    } else {
      setGeminiNote(res.reason || 'Gemini unavailable — local symptom lexicon baseline used.');
    }
  };

  const buildPatientVitalPayload = (): VitalSigns => {
    const s = evalResult.sanitization.sanitizedVitals;
    return {
      heartRate: s.heartRate ?? 0,
      bloodPressureSys: s.bloodPressureSys ?? 0,
      bloodPressureDia: s.bloodPressureDia ?? 0,
      spO2: s.spO2 ?? 0,
      respiratoryRate: s.respiratoryRate ?? 0,
      temperatureC: s.temperatureC ?? 0,
      gcs: s.gcs,
    };
  };

  const handleSaveDecision = async (mode: 'confirm' | 'override') => {
    const trimmedReason = decisionReason.trim();
    if (!trimmedReason) {
      setDecisionError('Please enter a reason before saving (required for both accept and override).');
      return;
    }
    if (!ageInput.trim()) {
      setDecisionError('Enter age in completed years. Enter 0 for an infant.');
      return;
    }
    if (parsedAgeYears < 2 && !ageMonthsInput.trim()) {
      setDecisionError('Enter age in completed months for a child under 2 years.');
      return;
    }
    if (!arrivalMode) {
      setDecisionError('Select how the patient arrived.');
      return;
    }
    if (activeRole === 'Admin' && adminAuditReason.trim().length < 5) {
      setDecisionError('Admin clinical audit justification (min 5 characters) is required before saving.');
      return;
    }
    setDecisionError(null);

    const chosenPriority: AcuityPriority =
      mode === 'override' ? overridePriority : evalResult.recommendedPriority;

    try {
      if (savedRecord?.patientId) {
        reviewTriage(savedRecord.patientId, mode, chosenPriority, trimmedReason);
        setSavedRecord({
          patientId: savedRecord.patientId,
          decision: mode === 'confirm' ? 'Accepted' : 'Overridden',
          priority: chosenPriority,
          department: effectiveDepartment,
          reason: trimmedReason,
          abstained: evalResult.abstained,
        });
      } else {
        const pid = await submitNewTriageCase({
        name: name.trim(),
        age: parsedAgeYears,
        ageMonths: parsedAgeMonths,
        gender,
        pregnant: pregnancy,
        arrivalMode,
        arrivalTimestamp,
        visitCode,
        department: effectiveDepartment,
        chiefComplaint: chiefComplaint.trim(),
        vitals: buildPatientVitalPayload(),
        knownConditions,
        currentMedicines,
        fullEvaluation: evalResult,
        decision: mode,
        overridePriority: mode === 'override' ? overridePriority : undefined,
        decisionReason: trimmedReason,
        });
        setSavedRecord({
          patientId: pid,
          decision: mode === 'confirm' ? 'Accepted' : 'Overridden',
          priority: chosenPriority,
          department: effectiveDepartment,
          reason: trimmedReason,
          abstained: evalResult.abstained,
        });
      }
    } catch {
      setDecisionError('Could not save the visit. Check the staff session and connection.');
      return;
    }

    if (mode === 'override') {
      setShowOverridePanel(false);
    }
  };

  const triageLogs = auditLogs.filter(
    a =>
      a.actionType === 'Triage Recommendation' ||
      a.actionType === 'Clinician Confirmation' ||
      a.actionType === 'Clinician Override' ||
      a.actionType === 'Triage Accepted' ||
      a.actionType === 'Triage Overridden',
  );

  const savedPatientObj = savedRecord
    ? patients.find(p => p.id === savedRecord.patientId)
    : undefined;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 xl:grid-cols-[minmax(280px,0.8fr)_minmax(340px,1.2fr)]">
        <ArrivingPanel compact />
        <AmbulanceMiniMapCard />
      </div>

      {/* Preset Test Scenarios */}
      <div className="bg-surface p-3.5 rounded-xl border border-border shadow-xs">
        <span className="text-xs font-bold uppercase tracking-wider text-text-muted block mb-2">
          Load Clinical Scenario Presets (Demo Data)
        </span>
        <div className="flex flex-wrap gap-2">
          {PRESET_CASES.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => loadPreset(preset)}
              className="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-surface-muted hover:bg-primary/10 hover:text-primary text-text border border-border transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Step 1 Structured Intake (7 Cols) */}
        <div className="lg:col-span-7 bg-surface rounded-xl border border-border p-5 shadow-xs space-y-4">
          <div className="pb-2 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-bold text-text">1. Patient Intake, History & Vitals</h3>
            <span className="text-xs text-text-muted">Arrival time is recorded automatically</span>
          </div>
          <div className="grid gap-2 rounded-lg border border-border bg-surface-muted p-3 text-sm sm:grid-cols-2">
            <p><span className="text-text-muted">Visit ID</span><br/><strong className="font-mono">{visitCode}</strong></p>
            <p><span className="text-text-muted">Arrival time</span><br/><strong>{new Date(arrivalTimestamp).toLocaleString()}</strong></p>
          </div>

          <div className="space-y-4 text-xs">
            {/* Demographics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              <div>
                <label htmlFor="triage-name" className="block text-text font-semibold mb-1">
                  Patient Full Name
                </label>
                <input
                  id="triage-name"
                  type="text"
                  value={name}
                  onChange={e => {
                    setName(e.target.value);
                    setSavedRecord(null);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <div>
                <label htmlFor="triage-age" className="block text-text font-semibold mb-1">
                  Age (Years)
                </label>
                <input
                  id="triage-age"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="120"
                  step="1"
                  value={ageInput}
                  onChange={e => {
                    setAgeInput(e.target.value);
                    setSavedRecord(null);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              {parsedAgeYears < 2 && <div>
                <label htmlFor="triage-age-months" className="block text-text font-semibold mb-1">Age (Completed Months, under 2 years)</label>
                <input id="triage-age-months" type="number" min="0" max="23" step="1" value={ageMonthsInput} onChange={event => { setAgeMonthsInput(event.target.value); setSavedRecord(null); }} className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40" />
              </div>}

              <div>
                <label htmlFor="triage-sex" className="block text-text font-semibold mb-1">
                  Sex
                </label>
                <select
                  id="triage-sex"
                  value={gender}
                  onChange={e => {
                    setGender(e.target.value as 'Female' | 'Male' | 'Other');
                    setSavedRecord(null);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label htmlFor="triage-pregnancy" className="block text-text font-semibold mb-1">Pregnant?</label>
                <select id="triage-pregnancy" value={pregnancy} onChange={event => setPregnancy(event.target.value as typeof pregnancy)} className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text"><option value="unknown">Not known / not asked</option><option value="no">No</option><option value="yes">Yes</option></select>
              </div>

              <div>
                <label htmlFor="triage-arrival-mode" className="block text-text font-semibold mb-1">Arrival mode</label>
                <select id="triage-arrival-mode" required value={arrivalMode} onChange={event => setArrivalMode(event.target.value as typeof arrivalMode)} className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text"><option value="">Select arrival mode</option><option value="walk_in">Walk-in</option><option value="family">Brought by family</option><option value="ambulance">Ambulance</option></select>
              </div>
            </div>

            {/* Complaint in patient's own words */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="triage-complaint" className="text-text font-semibold">
                  Complaint (in the patient&apos;s words)
                </label>
                <button
                  type="button"
                  onClick={handleRunGeminiTagging}
                  disabled={geminiLoading || chiefComplaint.trim().length < 3}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-surface-muted text-primary border border-border hover:bg-primary/10 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${geminiLoading ? 'animate-spin' : ''}`} />
                  <span>{geminiLoading ? 'Checking Gemini...' : 'Check Gemini Tags'}</span>
                </button>
              </div>
              <textarea
                id="triage-complaint"
                rows={3}
                value={chiefComplaint}
                onChange={e => {
                  setChiefComplaint(e.target.value);
                  setGeminiExtraTags([]);
                  setSavedRecord(null);
                }}
                placeholder="Type what the patient says is wrong, in their own words..."
                className="w-full min-h-[88px] px-3 py-2.5 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <div className="mt-3">
                <SymptomLanguageChips
                  selected={selectedSymptomIds}
                  onToggle={toggleSymptomChip}
                  language={symptomLanguage}
                />
              </div>
            </div>

            {/* Known Conditions */}
            <div>
              <label htmlFor="triage-conditions" className="block text-text font-semibold mb-1.5">
                Known Conditions
              </label>
              <ConditionSuggestions onSelect={condition => {
                setSelectedConditions(previous => previous.includes(condition.name) ? previous : [...previous, condition.name]);
                const floor = Math.max(1, Math.min(5, Math.round(condition.minLevelHint))) as AcuityPriority;
                setCatalogUrgencyFloor(previous => previous === null ? floor : Math.min(previous, floor) as AcuityPriority);
                setSavedRecord(null);
              }} />
              <div className="flex flex-wrap gap-2 mb-2">
                {KNOWN_CONDITION_OPTIONS.map(cond => {
                  const active = selectedConditions.includes(cond);
                  return (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => toggleChip(selectedConditions, setSelectedConditions, cond)}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-primary text-primary-contrast border-primary'
                          : 'bg-surface-muted text-text border-border hover:bg-surface'
                      }`}
                    >
                      {cond}
                    </button>
                  );
                })}
              </div>
              <input
                id="triage-conditions"
                type="text"
                value={customConditionsText}
                onChange={e => {
                  setCustomConditionsText(e.target.value);
                  setSavedRecord(null);
                }}
                placeholder="Add other conditions (comma-separated, e.g. Stroke history, Cirrhosis)"
                className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            {/* Current Medicines */}
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="triage-medicines" className="flex items-center gap-1.5 text-text font-semibold">
                  <Pill className="w-4 h-4 text-accent" />
                  <span>Current Medicines</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2 mb-2">
                {MEDICINE_OPTIONS.map(med => {
                  const active = selectedMedicines.includes(med);
                  return (
                    <button
                      key={med}
                      type="button"
                      onClick={() => toggleChip(selectedMedicines, setSelectedMedicines, med)}
                      className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-primary text-primary-contrast border-primary'
                          : 'bg-surface-muted text-text border-border hover:bg-surface'
                      }`}
                    >
                      {med}
                    </button>
                  );
                })}
              </div>
              <input
                id="triage-medicines"
                type="text"
                value={customMedicinesText}
                onChange={e => {
                  setCustomMedicinesText(e.target.value);
                  setSavedRecord(null);
                }}
                placeholder="Add other medicines (comma-separated, e.g. Clopidogrel, Chemotherapy)"
                className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            {/* Vitals (raw entries; 0 -> missing, 96°C -> impossible & checked as Fahrenheit) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                  <span>Vital Signs (0 = Missing, Impossible values never used as real)</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-hr" className="text-xs text-text-muted font-medium block">
                    Heart Rate (bpm)
                  </label>
                  <input
                    id="vital-hr"
                    type="text"
                    inputMode="numeric"
                    value={heartRateInput}
                    onChange={e => {
                      setHeartRateInput(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">Normal: 60–100</span>
                </div>

                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-sbp" className="text-xs text-text-muted font-medium block">
                    Systolic BP (mmHg)
                  </label>
                  <input
                    id="vital-sbp"
                    type="text"
                    inputMode="numeric"
                    value={bpSysInput}
                    onChange={e => {
                      setBpSysInput(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">Normal: 100–130</span>
                </div>

                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-dbp" className="text-xs text-text-muted font-medium block">
                    Diastolic BP (mmHg)
                  </label>
                  <input
                    id="vital-dbp"
                    type="text"
                    inputMode="numeric"
                    value={bpDiaInput}
                    onChange={e => {
                      setBpDiaInput(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">Normal: 60–85</span>
                </div>

                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-spo2" className="text-xs text-text-muted font-medium block">
                    SpO2 (Pulse Ox %)
                  </label>
                  <input
                    id="vital-spo2"
                    type="text"
                    inputMode="numeric"
                    value={spO2Input}
                    onChange={e => {
                      setSpO2Input(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">Normal: 95–100%</span>
                </div>

                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-rr" className="text-xs text-text-muted font-medium block">
                    Resp Rate (/min)
                  </label>
                  <input
                    id="vital-rr"
                    type="text"
                    inputMode="numeric"
                    value={respRateInput}
                    onChange={e => {
                      setRespRateInput(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">Normal: 12–20</span>
                </div>

                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-temp" className="text-xs text-text-muted font-medium flex items-center gap-1">
                    <Thermometer className="w-3.5 h-3.5" />
                    <span>Temp (°C)</span>
                  </label>
                  <input
                    id="vital-temp"
                    type="text"
                    inputMode="decimal"
                    value={tempInput}
                    onChange={e => {
                      setTempInput(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">93–112 checked as °F</span>
                </div>

                <div className="bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="vital-gcs" className="text-xs text-text-muted font-medium block">
                    GCS (3–15)
                  </label>
                  <input
                    id="vital-gcs"
                    type="text"
                    inputMode="numeric"
                    value={gcsInput}
                    onChange={e => {
                      setGcsInput(e.target.value);
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-2.5 py-1.5 bg-surface border border-border rounded-lg text-[20px] leading-snug text-text font-bold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <span className="text-xs text-text-muted">15 = Fully alert</span>
                </div>

                <div className="sm:col-span-2 bg-surface-muted p-3 rounded-lg border border-border">
                  <label htmlFor="triage-department" className="text-xs text-text-muted font-medium block">
                    Department Routing (Auto-follows suggestion unless changed)
                  </label>
                  <select
                    id="triage-department"
                    value={manualDepartment}
                    onChange={e => {
                      setManualDepartment(e.target.value as Patient['department'] | 'Auto');
                      setSavedRecord(null);
                    }}
                    className="w-full min-h-[44px] mt-1 px-3 py-2 bg-surface border border-border rounded-lg text-sm text-text font-semibold focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option value="Auto">Suggested: {evalResult.suggestedDepartment}</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Cardiology">Cardiology</option>
                    <option value="Trauma">Trauma</option>
                    <option value="Internal Medicine">Internal Medicine</option>
                    <option value="Pediatrics">Pediatrics</option>
                    <option value="Outpatient">Outpatient</option>
                  </select>
                </div>
              </div>

              {/* Step 2 Live Sanitized Vitals Verification */}
              <div className="mt-4 p-3 rounded-lg bg-surface-muted border border-border space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Sanitized Vitals Used by Engine
                  </span>
                  <span className="text-xs text-text-muted">
                    {evalResult.sanitization.missingVitals.length === 0
                      ? 'All vitals verified'
                      : `${evalResult.sanitization.missingVitals.length} missing/discarded`}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="px-2 py-1.5 rounded bg-surface border border-border flex justify-between">
                    <span className="text-text-muted">HR</span>
                    <strong className={evalResult.sanitization.sanitizedVitals.heartRate !== undefined ? 'text-text' : 'text-amber-700 dark:text-amber-300'}>
                      {evalResult.sanitization.sanitizedVitals.heartRate !== undefined
                        ? `${evalResult.sanitization.sanitizedVitals.heartRate} bpm`
                        : 'Missing'}
                    </strong>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-surface border border-border flex justify-between">
                    <span className="text-text-muted">BP</span>
                    <strong className={evalResult.sanitization.sanitizedVitals.bloodPressureSys !== undefined && evalResult.sanitization.sanitizedVitals.bloodPressureDia !== undefined ? 'text-text' : 'text-amber-700 dark:text-amber-300'}>
                      {evalResult.sanitization.sanitizedVitals.bloodPressureSys !== undefined &&
                      evalResult.sanitization.sanitizedVitals.bloodPressureDia !== undefined
                        ? `${evalResult.sanitization.sanitizedVitals.bloodPressureSys}/${evalResult.sanitization.sanitizedVitals.bloodPressureDia}`
                        : 'Missing'}
                    </strong>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-surface border border-border flex justify-between">
                    <span className="text-text-muted">SpO2</span>
                    <strong className={evalResult.sanitization.sanitizedVitals.spO2 !== undefined ? 'text-text' : 'text-amber-700 dark:text-amber-300'}>
                      {evalResult.sanitization.sanitizedVitals.spO2 !== undefined
                        ? `${evalResult.sanitization.sanitizedVitals.spO2}%`
                        : 'Missing'}
                    </strong>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-surface border border-border flex justify-between">
                    <span className="text-text-muted">RR</span>
                    <strong className={evalResult.sanitization.sanitizedVitals.respiratoryRate !== undefined ? 'text-text' : 'text-amber-700 dark:text-amber-300'}>
                      {evalResult.sanitization.sanitizedVitals.respiratoryRate !== undefined
                        ? `${evalResult.sanitization.sanitizedVitals.respiratoryRate}/min`
                        : 'Missing'}
                    </strong>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-surface border border-border flex justify-between">
                    <span className="text-text-muted">Temp</span>
                    <strong className={evalResult.sanitization.sanitizedVitals.temperatureC !== undefined ? 'text-text' : 'text-rose-600 dark:text-rose-400'}>
                      {evalResult.sanitization.sanitizedVitals.temperatureC !== undefined
                        ? `${evalResult.sanitization.sanitizedVitals.temperatureC}°C`
                        : 'Missing'}
                    </strong>
                  </div>
                  <div className="px-2 py-1.5 rounded bg-surface border border-border flex justify-between">
                    <span className="text-text-muted">GCS</span>
                    <strong className={evalResult.sanitization.sanitizedVitals.gcs !== undefined ? 'text-text' : 'text-amber-700 dark:text-amber-300'}>
                      {evalResult.sanitization.sanitizedVitals.gcs !== undefined
                        ? `${evalResult.sanitization.sanitizedVitals.gcs}/15`
                        : 'Missing'}
                    </strong>
                  </div>
                </div>
                {evalResult.sanitization.fahrenheitCheck && (
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded border border-amber-200 dark:border-amber-800">
                    Fahrenheit check: {evalResult.sanitization.fahrenheitCheck.enteredValue}°F ={' '}
                    {evalResult.sanitization.fahrenheitCheck.convertedCelsius}°C (
                    {evalResult.sanitization.fahrenheitCheck.interpretation}) — not entered as real °C.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Steps 2-7 Console Output & Nurse Decision (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-surface rounded-xl border border-border p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
            <h3 className="text-sm font-bold text-text">2. Triage recommendation</h3>
              </div>
              <div className="flex items-center gap-2">
                <span
                  data-testid="triage-latency-ms"
                  className="text-xs font-semibold font-mono text-text bg-surface-muted px-2.5 py-1 rounded border border-border"
                >
                  Evaluated in {evalLatencyMs} ms (&lt; 1s)
                </span>
                <span className="text-xs font-semibold text-primary bg-surface-muted px-2.5 py-1 rounded border border-border">
                  Advisory Support
                </span>
              </div>
            </div>
            <p className="text-sm font-medium text-text-muted">Decision support only. A clinician decides.</p>

            {/* Step 6 Abstention vs Level Hero */}
            {evalResult.abstained ? (
              <div
                role="alert"
                className="p-4 rounded-xl border-2 border-[#B91C1C] bg-red-50 dark:bg-red-950/40 space-y-2"
              >
                <div className="flex items-center gap-2 text-[#B91C1C] dark:text-red-200">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <h4 className="font-bold text-sm">
                    {evalResult.abstentionHeadline || 'Cannot assess. Send to nurse now.'}
                  </h4>
                </div>
                <ul className="space-y-1 text-xs text-red-900 dark:text-red-100 list-disc pl-4">
                  {evalResult.abstentionReasons.map((reason, i) => (
                    <li key={i}>{reason}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <div className="p-4 rounded-xl border border-border bg-surface-muted flex flex-wrap items-center gap-4">
                  <div
                    className={`px-3.5 py-2.5 rounded-xl font-black text-lg border shadow-xs shrink-0 ${
                      TRIAGE_LEVEL_META[evalResult.recommendedPriority].heroClasses
                    }`}
                  >
                    {TRIAGE_LEVEL_META[evalResult.recommendedPriority].code}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={evalResult.recommendedPriority} />
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-text-muted">
                      <span>
                        Rule floor:{' '}
                        <strong className="text-text">
                          {evalResult.ruleBasedPriority !== null
                            ? TRIAGE_LEVEL_META[evalResult.ruleBasedPriority].code
                            : 'None'}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        Risk score: <strong className="text-text">{evalResult.riskScore}/100</strong> (
                        {TRIAGE_LEVEL_META[evalResult.modelPriority].code})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Appointment banner for non-urgent triage levels (L4 / L5) */}
                {evalResult.recommendedPriority >= 4 && (
                  <p className="mt-4 rounded-lg border border-border bg-surface-muted p-3 text-sm text-text-muted">
                    Continue with the staff queue and follow the clinician&apos;s advice.
                  </p>
                )}
              </>
            )}

            {/* Department Routing */}
            <div className="flex items-center justify-between bg-surface-muted px-3 py-2.5 rounded-lg border border-border text-xs">
              <div className="flex items-center gap-2 text-text-muted font-semibold">
                <Building2 className="w-4 h-4 text-green-600 dark:text-green-400" />
                <span>Department</span>
              </div>
              <span className="font-bold text-text">{effectiveDepartment}</span>
            </div>

            {/* Red Flags */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-text">
                <Flag className="w-3.5 h-3.5 text-rose-500" />
                <span>Red Flags</span>
              </div>
              {evalResult.redFlags.length > 0 ? (
                <ul className="space-y-1">
                  {evalResult.redFlags.map((flag, i) => (
                    <li
                      key={i}
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200 font-medium"
                    >
                      {flag}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-text-muted bg-surface-muted px-2.5 py-1.5 rounded-lg border border-border">
                  No emergency red flags detected.
                </p>
              )}
            </div>

            {/* Reasons in Plain Words */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-text">
                <FileText className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                <span>Reasons in Plain Words</span>
              </div>
              <ul className="space-y-1.5">
                {evalResult.plainReasons.map((reason, i) => (
                  <li
                    key={i}
                    className="text-xs text-text flex items-start gap-2 bg-surface-muted p-2 rounded-lg border border-border"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-green-600 dark:bg-green-400 mt-1.5 shrink-0" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Matched Symptom Lexicon Tags (Local baseline + optional Gemini extras) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-text">Matched Symptom Tags (Fixed Lexicon)</span>
                <span className="text-xs text-text-muted">
                  {evalResult.localSymptomTags.length} local • {evalResult.geminiExtraTags.length} Gemini
                </span>
              </div>
              {evalResult.matchedSymptomTags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {evalResult.localSymptomTags.map(tagId => (
                    <span
                      key={`local-${tagId}`}
                      className="px-2 py-0.5 rounded text-xs font-semibold bg-surface-muted border border-border text-text"
                      title="Matched locally from fixed lexicon"
                    >
                      {lexiconLookup.get(tagId)?.label || tagId} (Local)
                    </span>
                  ))}
                  {evalResult.geminiExtraTags.map(tagId => (
                    <span
                      key={`gemini-${tagId}`}
                      className="px-2 py-0.5 rounded text-xs font-semibold bg-green-50 dark:bg-green-950/60 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-200"
                      title="Added by Gemini from the fixed lexicon"
                    >
                      {lexiconLookup.get(tagId)?.label || tagId} (Gemini)
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-muted">No fixed symptom tags matched from complaint text.</p>
              )}
              <p className="text-xs text-text-muted">{geminiNote}</p>
            </div>

            {/* Warnings (Sanitization, Fahrenheit Check, Drug Interactions, Safety Lock) */}
            {evalResult.warnings.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                  <span>Warnings & Vital Checks</span>
                </div>
                <ul className="space-y-1.5">
                  {evalResult.warnings.map((warning, i) => (
                    <li
                      key={i}
                      className="text-xs px-2.5 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100"
                    >
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Step 7: Nurse Accept or Override (both saved with reason) */}
            <div className="pt-3 border-t border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text">Nurse Decision (Saved with Reason)</span>
                <span className="text-xs text-text-muted font-medium">Staff: {activeRole}</span>
              </div>

              <div>
                <label htmlFor="triage-decision-reason" className="block text-xs font-semibold text-text mb-1">
                  Reason for Accepting or Overriding
                </label>
                <input
                  id="triage-decision-reason"
                  type="text"
                  value={decisionReason}
                  onChange={e => {
                    setDecisionReason(e.target.value);
                    if (decisionError) setDecisionError(null);
                  }}
                  placeholder="Enter reason (saved for both Accept and Override)..."
                  className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                {activeRole === 'Admin' && (
                  <div className="mt-2">
                    <label htmlFor="triage-admin-audit" className="block text-xs font-semibold text-warning mb-1">
                      Admin Audit Entry Justification (Required for Admin Clinical Edits)
                    </label>
                    <input
                      id="triage-admin-audit"
                      type="text"
                      value={adminAuditReason}
                      onChange={e => {
                        setAdminAuditReason(e.target.value);
                        if (decisionError) setDecisionError(null);
                      }}
                      placeholder="Mandatory governance audit reason for Admin edit..."
                      className="w-full min-h-[44px] px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                )}
                {decisionError && (
                  <PageErrorAlert
                    className="mt-2"
                    title="Missing required clinical input"
                    message={decisionError}
                    onDismiss={() => setDecisionError(null)}
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveDecision('confirm')}
                  className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 bg-primary hover:opacity-90 text-primary-contrast rounded-lg text-xs font-semibold shadow-xs transition-opacity"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{evalResult.abstained ? 'Send to Nurse & Save Reason' : 'Accept & Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowOverridePanel(prev => !prev)}
                  className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 bg-surface-muted hover:bg-surface text-text border border-border rounded-lg text-xs font-semibold transition-colors"
                >
                  <ShieldAlert className="w-4 h-4 text-primary" />
                  <span>Override Level</span>
                </button>
              </div>

              {showOverridePanel && (
                <div className="p-3 bg-surface-muted border border-border rounded-lg space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="override-priority-select" className="font-bold text-text">
                      Select Nurse Override Level:
                    </label>
                    <select
                      id="override-priority-select"
                      value={overridePriority}
                      onChange={e => setOverridePriority(Number(e.target.value) as AcuityPriority)}
                      className="min-h-[44px] bg-surface border border-border rounded-lg px-3 py-2 font-bold text-text"
                    >
                      <option value={1}>L1 Resuscitation</option>
                      <option value={2}>L2 Emergent</option>
                      <option value={3}>L3 Urgent</option>
                      <option value={4}>L4 Less urgent</option>
                      <option value={5}>L5 Non-urgent</option>
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowOverridePanel(false)}
                      className="min-h-[44px] px-3.5 py-2 text-text-muted hover:text-text text-xs rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveDecision('override')}
                      className="min-h-[44px] px-4 py-2 bg-primary hover:opacity-90 text-primary-contrast rounded-lg font-semibold text-xs"
                    >
                      Override & Save
                    </button>
                  </div>
                </div>
              )}

              {savedRecord && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Saved ({savedRecord.decision}):</span>
                      <PriorityBadge priority={savedRecord.priority} />
                      <span>• {savedRecord.department}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPatientId(savedRecord.patientId)}
                      className="min-h-[44px] px-2 text-xs font-semibold text-primary underline"
                    >
                      View Record
                    </button>
                  </div>
                  <p className="text-xs text-emerald-900 dark:text-emerald-100">
                    <strong>Reason saved:</strong> {savedPatientObj?.triageDecisionReason || savedRecord.reason}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Triage Decision Audit History */}
          <div className="bg-surface rounded-xl border border-border p-4 shadow-xs">
            <h4 className="text-xs font-bold text-text-muted uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Triage Decision Audit History</span>
            </h4>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {triageLogs.length === 0 ? (
                <EmptyState
                  title="No triage decisions recorded yet"
                  description="Accept or override a triage evaluation above to log an auditable clinical record."
                  className="py-6"
                />
              ) : (
                triageLogs.slice(0, 5).map(log => (
                  <div key={log.id} className="p-2.5 bg-surface-muted rounded-lg border border-border text-xs">
                    <div className="flex justify-between text-xs text-text-muted">
                      <span className="font-semibold text-text">{log.actionType}</span>
                      <span>{log.timestamp}</span>
                    </div>
                    <p className="text-text-muted text-xs mt-0.5">{log.details}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
