import lexicon from './intake-lexicon.json';
import { cleanVitals, evaluateRulesOnly, type CleanVitals, type RulesOnlyLevel } from './section8';

export interface RawIntakeVitals {
  heartRate?: number | string | null;
  bloodPressureSys?: number | string | null;
  bloodPressureDia?: number | string | null;
  spO2?: number | string | null;
  respiratoryRate?: number | string | null;
  temperatureC?: number | string | null;
  gcs?: number | string | null;
}

export interface RawTriageIntake {
  visitId?: string;
  arrivalTimestamp?: string;
  ageYears: number | string;
  ageMonths?: number | string | null;
  sex?: 'Female' | 'Male' | 'Other' | 'F' | 'M' | 'O' | string;
  pregnant?: boolean | 'yes' | 'no' | 'unknown' | 'Y' | 'N';
  complaint: string;
  knownConditions?: string | string[];
  currentMedications?: string | string[];
  arrivalMode?: string;
  vitals?: RawIntakeVitals;
}

export interface BuiltTriageFeatures {
  vitals: CleanVitals;
  ageYears: number;
  pregnant: boolean;
  respiratoryDistress: boolean;
  redFlags: string[];
  features: Record<string, number | boolean>;
  normalizedText: string;
  warnings: string[];
}

export interface TriageRawResult extends BuiltTriageFeatures {
  level: RulesOnlyLevel;
  department: string;
  rulesFired: string[];
  reasons: string[];
  abstained: boolean;
  abstentionMessage?: string;
  modelDecision?: {
    name: string;
    level: 1 | 2 | 3 | 4 | 5;
    /** Model's probability for the selected level; it is not clinical certainty. */
    confidence: number;
    emergencyScore: number;
    emergencyDetected: boolean;
  };
}

type LexiconFeature = { name: string; patterns: string[] };
const lexiconFeatures = lexicon.features as LexiconFeature[];
const redFlagCodes = lexicon.redFlagCodes as string[];
const specials = lexicon.special;

/** Match Python's text normalization: lowercase, collapse 3+ repeats, and strip punctuation. */
export function normalizeTriageText(value: string): string {
  return value.toLocaleLowerCase()
    .replace(/(.)\1{2,}/gu, '$1')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const asNumber = (value: number | string | null | undefined): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const textValue = (value?: string | string[]) => Array.isArray(value) ? value.join(' ') : value ?? '';
const hasPattern = (text: string, patterns: string[]) => patterns.some(pattern => text.includes(normalizeTriageText(pattern)));
const hasUnnegatedPattern = (text: string, patterns: string[]) => patterns.some(pattern => {
  const needle = normalizeTriageText(pattern);
  let start = 0;
  while (needle) {
    const index = text.indexOf(needle, start);
    if (index < 0) return false;
    const prefix = text.slice(0, index);
    if (!/(?:^|\b)(?:not|no|never|denies|deny|without)(?:\s+\w+){0,2}\s*$/.test(prefix)) return true;
    start = index + needle.length;
  }
  return false;
});

function computeRedFlags(features: Record<string, number | boolean>, vitals: CleanVitals, age: number, sex: string, pregnant: boolean): string[] {
  const has = (name: string) => Boolean(features[name]);
  const fired: string[] = [];
  const fire = (code: string) => { if (redFlagCodes.includes(code)) fired.push(code); };
  const flag = (name: string) => `RF_${name.replace(/^rf_/, '').toUpperCase()}`;

  const contextGated = new Set([
    'rf_pregnancy_bleeding', 'rf_reduced_fetal_movement', 'rf_high_fever_infant',
    'rf_child_danger_signs', 'rf_eclampsia_signs', 'rf_dengue_warning', 'rf_testicular_torsion',
  ]);
  for (const feature of lexiconFeatures) {
    if (feature.name.startsWith('rf_') && !contextGated.has(feature.name) && has(feature.name)) fire(flag(feature.name));
  }
  const pregnancyContext = !sex.trim().toUpperCase().startsWith('M') && (pregnant || has('ctx_pregnancy'));
  if (has('rf_pregnancy_bleeding') && pregnancyContext) fire('RF_PREGNANCY_BLEEDING');
  if (has('rf_reduced_fetal_movement') && pregnancyContext) fire('RF_REDUCED_FETAL_MOVEMENT');
  if (has('rf_eclampsia_signs')) fire('RF_ECLAMPSIA_SIGNS');
  if (has('rf_dengue_warning')) fire('RF_DENGUE_WARNING');
  if (age < 0.25 && (has('rf_high_fever_infant') || (vitals.tempC !== undefined && vitals.tempC >= 38))) fire('RF_HIGH_FEVER_INFANT');
  if (age < 5 && has('rf_child_danger_signs')) fire('RF_CHILD_DANGER_SIGNS');
  else if (age < 5 && has('rf_seizure') && has('ctx_fever')) fire('RF_CHILD_DANGER_SIGNS');
  if (has('rf_sepsis_signs') || (has('ctx_fever') && vitals.sbp !== undefined && vitals.sbp <= 90)) fire('RF_SEPSIS_SIGNS');
  if (has('ctx_diarrhoea') || has('ctx_vomiting')) {
    if (has('rf_altered_sensorium') && has('ctx_severity_amplifier')) fire('RF_SEVERE_DEHYDRATION');
  }
  if (has('ctx_diabetes') && has('ctx_vomiting') && has('rf_altered_sensorium') && has('ctx_severity_amplifier')) fire('RF_DKA_SIGNS');
  if (has('ctx_diabetes') && has('rf_altered_sensorium') && !has('rf_dka_signs')) fire('RF_HYPOGLYCAEMIA');
  if (vitals.tempC !== undefined && vitals.tempC >= 40 && has('rf_altered_sensorium')) fire('RF_HEAT_STROKE');
  if (sex.trim().toUpperCase().startsWith('M') && has('rf_testicular_torsion')) fire('RF_TESTICULAR_TORSION');
  return [...new Set(fired)].sort();
}

/** Build the exact input contract consumed by evaluateRulesOnly from intake fields. */
export function buildFeatures(rawIntake: RawTriageIntake): BuiltTriageFeatures {
  const rawVitals = rawIntake.vitals ?? {};
  const as = asNumber;
  const vitals = cleanVitals({
    sbp: as(rawVitals.bloodPressureSys), dbp: as(rawVitals.bloodPressureDia),
    hr: as(rawVitals.heartRate), tempC: as(rawVitals.temperatureC), spo2: as(rawVitals.spO2),
  });
  const complaint = normalizeTriageText(rawIntake.complaint ?? '');
  const known = normalizeTriageText(textValue(rawIntake.knownConditions));
  const medicines = normalizeTriageText(textValue(rawIntake.currentMedications));
  const combined = [complaint, known, medicines].filter(Boolean).join(' ');
  const ageYears = Math.max(0, as(rawIntake.ageYears) ?? 0);
  const months = as(rawIntake.ageMonths);
  const age = months !== undefined && ageYears < 2 ? ageYears + months / 12 : ageYears;
  const isMale = /^(?:m|male)$/i.test(String(rawIntake.sex ?? '').trim());
  // Sex and pregnancy are separate fields clinically, but this intake excludes an impossible male/pregnant combination.
  const pregnant = !isMale && (rawIntake.pregnant === true || rawIntake.pregnant === 'yes' || rawIntake.pregnant === 'Y'
    || /pregnan|garbhvati|expecting|maternity/.test(known));
  const values: Record<string, number | boolean> = {};
  for (const feature of lexiconFeatures) {
    const currentSymptom = feature.name.startsWith('l1_') || feature.name.startsWith('rf_');
    const source = currentSymptom ? complaint : combined;
    values[feature.name] = currentSymptom
      ? hasUnnegatedPattern(source, feature.patterns)
      : hasPattern(source, feature.patterns);
  }

  values.rf_chest_pain_cardiac = Boolean(values.rf_chest_pain_cardiac)
    || hasUnnegatedPattern(complaint, specials.chestPain.patterns);
  values.rf_resp_distress = Boolean(values.rf_resp_distress)
    || hasUnnegatedPattern(complaint, specials.respiratoryDistress.patterns);
  values.rf_pregnancy_bleeding = Boolean(values.rf_pregnancy_bleeding)
    || hasUnnegatedPattern(complaint, specials.pregnancyBleeding.patterns);
  const eclampsiaSymptom = hasUnnegatedPattern(complaint, specials.eclampsia.dangerSymptoms);
  const pregnancyContext = !isMale && (pregnant || Boolean(values.ctx_pregnancy));
  values.rf_eclampsia_signs = hasUnnegatedPattern(complaint, specials.eclampsia.explicitPatterns)
    || (pregnancyContext && eclampsiaSymptom);
  values.rf_dengue_warning = hasUnnegatedPattern(complaint, specials.dengue.feverPatterns)
    && hasUnnegatedPattern(complaint, specials.dengue.durationPatterns)
    && hasUnnegatedPattern(complaint, specials.dengue.warningPatterns)
    && !hasPattern(complaint, specials.dengue.alternateSourcePatterns);

  values.dept_obs_gynaec = Boolean(values.dept_obs_gynaec);
  values.ctx_pregnancy = pregnancyContext;
  values.is_pregnant = pregnant;
  values.is_empty = complaint.length === 0;
  values.complaint_len = complaint.length;
  values.is_unassessable_complaint = complaint.length === 0
    || (specials.unassessableComplaints as string[]).some(pattern => normalizeTriageText(pattern) === complaint);
  values.rf_poisoning = Boolean(values.rf_poisoning);
  values.rf_altered_sensorium = Boolean(values.rf_altered_sensorium);
  values.rf_severe_bleeding = Boolean(values.rf_severe_bleeding);
  values.rf_anaphylaxis = Boolean(values.rf_anaphylaxis);
  values.rf_hypoglycaemia = Boolean(values.rf_hypoglycaemia);
  values.rf_dka_signs = Boolean(values.rf_dka_signs);
  values.rf_resp_distress = Boolean(values.rf_resp_distress);
  values.rf_dengue_warning = Boolean(values.rf_dengue_warning);

  const warnings = [...vitals.warnings];
  const redFlags = computeRedFlags(values, vitals, age, rawIntake.sex ?? '', pregnant);
  return {
    vitals, ageYears: age, pregnant, respiratoryDistress: Boolean(values.rf_resp_distress),
    redFlags, features: values, normalizedText: combined, warnings,
  };
}

/** Rules-only adapter. It never calls the retired model or lowers a Section 8 floor. */
export function triageRaw(rawIntake: RawTriageIntake): TriageRawResult {
  const built = buildFeatures(rawIntake);
  const complaint = normalizeTriageText(rawIntake.complaint ?? '');
  const uninformative = Boolean(built.features.is_unassessable_complaint)
    || /^(?:not sure|unclear)$/.test(complaint);
  const usableComplaint = uninformative ? '' : complaint;
  const features: Record<string, number | boolean> = { ...built.features, is_empty: !complaint, is_unassessable_complaint: uninformative, complaint_len: usableComplaint.length };
  const decision = evaluateRulesOnly({ ...built, features });
  const abstained = decision.triageLevel === 'ABSTAIN';
  const reasons = [
    ...decision.vitalRules.map(rule => `Primer Section 8 rule ${rule} fired.`),
    ...(features.l1_unresponsive ? ['Primer Step A: unresponsive or responding only to pain; immediate clinician assessment is required.'] : []),
    ...(features.l1_active_convulsions ? ['Primer Step A: active convulsions are reported; immediate clinician assessment is required.'] : []),
    ...(features.l1_uncontrolled_major_bleeding ? ['Primer Step A: uncontrolled major bleeding is reported; immediate clinician assessment is required.'] : []),
    ...decision.redFlags.map(code => `${code} is present in the intake text or vitals.`),
    ...(abstained ? ['The complaint is unassessable and no more than one usable vital is available.'] : []),
  ];
  return {
    ...built,
    level: decision.triageLevel,
    department: decision.department,
    rulesFired: decision.vitalRules,
    reasons,
    abstained,
    abstentionMessage: abstained ? 'Cannot assess. Send to nurse now.' : undefined,
  };
}
