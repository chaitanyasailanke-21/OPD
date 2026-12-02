/**
 * src/engine/score.ts
 *
 * Step 4 of the AIMS triage pipeline — logistic-regression risk scoring.
 *
 * Responsibilities:
 *  - Extract 9 normalised features from a CleanIntake + matched tag array
 *  - Run the logistic-regression model loaded from model.json at module init
 *  - Validate that the cost-matrix ordering satisfies the asymmetric penalty constraint
 *    (underTriageEmergency > underTriageOther > abstain > overTriage)
 *  - Compute calibrated emergency probability in [0, 1]
 *  - Map probability to an AcuityPriority level (1–5) using the model's thresholds
 *  - Return the top-3 feature drivers by absolute contribution magnitude
 *
 * NOTE: The escalate-only constraint (model may never lower a hard-rule level) is NOT
 * enforced here. It is enforced by src/engine/index.ts after both rule and model results
 * are assembled.
 *
 * Requirements addressed: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 10.3
 */

import modelData from './model.json';
import type { CleanIntake } from './sanitize';

// ---------------------------------------------------------------------------
// Re-exported from model.json (structural type mirrors the JSON shape)
// ---------------------------------------------------------------------------

type ModelJson = {
  intercept: number;
  thresholds: {
    l1: number;
    l2: number;
    borderlineHigh: number;
    borderlineLow: number;
    l3: number;
  };
  coefficients: Record<string, number>;
  featureLabels: Record<string, string>;
  costMatrix: {
    underTriageEmergency: number;
    underTriageOther: number;
    abstain: number;
    overTriage: number;
  };
};

// ---------------------------------------------------------------------------
// Public interfaces
// ---------------------------------------------------------------------------

/**
 * A single feature's contribution to the model's log-odds output.
 * `direction` indicates whether this feature pushed the score toward
 * higher urgency ('up') or lower urgency ('down').
 */
export interface ModelDriver {
  /** Internal feature key matching a key in model.json coefficients */
  featureKey: string;
  /** Human-readable label from model.json featureLabels */
  label: string;
  /** Signed contribution to log-odds: coeff[i] × feature[i] */
  contribution: number;
  /** Urgency direction of this feature's influence */
  direction: 'up' | 'down';
}

/**
 * Output of scoreModel().
 *
 * `suggestedLevel` reflects the model's unconstrained recommendation.
 * The escalate-only constraint is enforced by the pipeline orchestrator.
 */
export interface ModelResult {
  /** Calibrated probability of emergency-level care being required, in [0, 1] */
  emergencyProbability: number;
  /** AcuityPriority level (1 = most urgent, 5 = least urgent) derived from probability thresholds */
  suggestedLevel: 1 | 2 | 3 | 4 | 5;
  /** Top-3 feature drivers sorted by |contribution| descending */
  drivers: ModelDriver[];
}

// ---------------------------------------------------------------------------
// Module-level constants extracted from model.json at import time (Req 5.1)
// ---------------------------------------------------------------------------

const model = modelData as ModelJson;

// Cost-matrix ordering validation (Req 5.6)
// Must satisfy: underTriageEmergency > underTriageOther > abstain > overTriage
const cm = model.costMatrix;
if (
  !(
    cm.underTriageEmergency > cm.underTriageOther &&
    cm.underTriageOther > cm.abstain &&
    cm.abstain > cm.overTriage
  )
) {
  throw new Error(
    `[score.ts] Cost matrix ordering invariant violated. ` +
      `Required: underTriageEmergency(${cm.underTriageEmergency}) > ` +
      `underTriageOther(${cm.underTriageOther}) > ` +
      `abstain(${cm.abstain}) > overTriage(${cm.overTriage}). ` +
      `Fix model.json and rebuild.`,
  );
}

const { intercept, thresholds, coefficients, featureLabels } = model;

// ---------------------------------------------------------------------------
// Tag severity weights (inline — mirrors lexicon.json severity field)
// These are fixed by the clinical lexicon specification and are not dynamically
// loaded here to avoid a circular or cross-module dependency at score time.
// The lexicon assigns severity 1–5; we map to a 0–1 scale for the feature.
// ---------------------------------------------------------------------------

/**
 * Per-tag severity weights derived from the clinical lexicon specification.
 * severity 1 → most severe (cardiac_arrest, unresponsive, …)
 * severity 5 → least severe
 * Scores are stored inverted (higher number = more urgent) on the 1–5 scale.
 */
const TAG_SEVERITY: Record<string, number> = {
  // severity 1 (most severe)
  cardiac_arrest: 1,
  unresponsive: 1,
  // severity 2
  chest_pain: 2,
  stroke_signs: 2,
  shortness_of_breath: 2,
  anaphylaxis: 2,
  seizure: 2,
  severe_bleeding: 2,
  vomiting_blood: 2,
  suicidal_ideation: 2,
  poisoning: 2,
  snake_bite: 2,
  // severity 3
  palpitations: 3,
  wheezing_asthma: 3,
  trauma_injury: 3,
  pregnancy_related: 3,
  drowsiness: 3,
  confusion: 3,
  // severity 4
  fever: 4,
  nausea_vomiting: 4,
  poor_feeding: 4,
  rash_allergy: 4,
  dizziness: 4,
  headache: 4,
  abdominal_pain: 4,
  back_pain: 4,
  urinary_symptoms: 4,
  // severity 5 (least severe)
  eye_symptoms: 5,
  ear_nose_throat: 5,
  skin_wound: 5,
  fatigue: 5,
  cough: 5,
};

/**
 * High-risk known condition keywords mapped to a risk weight (0.0–1.0).
 * Multiple matching conditions accumulate, capped at 1.0.
 */
const CONDITION_RISK_WEIGHTS: { keywords: string[]; weight: number }[] = [
  { keywords: ['diabetes', 'diabetic', 'dm'], weight: 0.4 },
  { keywords: ['cardiac', 'heart', 'coronary', 'cad', 'heart failure', 'af ', 'atrial fibrillation'], weight: 0.5 },
  { keywords: ['respiratory', 'copd', 'asthma', 'emphysema', 'pulmonary'], weight: 0.4 },
  { keywords: ['renal', 'kidney', 'ckd', 'dialysis'], weight: 0.4 },
  { keywords: ['cancer', 'malignancy', 'oncology', 'chemotherapy'], weight: 0.3 },
  { keywords: ['immunosuppressed', 'hiv', 'transplant', 'steroids'], weight: 0.3 },
  { keywords: ['anticoagulant', 'warfarin', 'heparin', 'blood thinner'], weight: 0.2 },
];

// ---------------------------------------------------------------------------
// Private feature-extraction helpers
// ---------------------------------------------------------------------------

/** Clamp a value to [min, max]. */
function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Normalise SpO2 from the clinical range [50, 100] to [0, 1].
 * Lower SpO2 → higher urgency → higher normalised value.
 * Missing → 0.5 (conservative unknown).
 */
function extractSpO2Norm(spO2: number | undefined): number {
  if (spO2 === undefined) return 0.5;
  // Invert: SpO2 of 50 maps to 1.0 (most dangerous), 100 maps to 0.0
  return clamp((100 - spO2) / 50, 0, 1);
}

/**
 * Normalise systolic BP from [50, 300] to [0, 1].
 * Very low or very high → higher urgency → higher value.
 * We model risk as distance from 120 mmHg (normal), capped at max distance = 100.
 * Missing → 0.5.
 */
function extractSystolicNorm(sys: number | undefined): number {
  if (sys === undefined) return 0.5;
  const distance = Math.abs(sys - 120);
  return clamp(distance / 100, 0, 1);
}

/**
 * Normalise pulse from [20, 250] to [0, 1].
 * Distance from 85 bpm (normal adult resting), scaled by 85 bpm.
 * Missing → 0.5.
 */
function extractPulseNorm(hr: number | undefined): number {
  if (hr === undefined) return 0.5;
  const distance = Math.abs(hr - 85);
  return clamp(distance / 85, 0, 1);
}

/**
 * Normalise temperature from [30, 45] to [0, 1].
 * Distance from 37°C (normal), max clinical deviation ≈ 7°C.
 * Missing → 0.5.
 */
function extractTempNorm(tempC: number | undefined): number {
  if (tempC === undefined) return 0.5;
  const distance = Math.abs(tempC - 37);
  return clamp(distance / 7, 0, 1);
}

/**
 * Age-based risk factor mapped to [0, 1].
 * Infants (< 1 yr) and elderly (≥ 75) carry higher risk.
 * Missing (ageIsEstimated) → 0.5.
 */
function extractAgeRisk(age: number | undefined, ageIsEstimated: boolean): number {
  if (ageIsEstimated || age === undefined) return 0.5;
  if (age < 1) return 1.0;
  if (age < 3) return 0.8;
  if (age < 12) return 0.4;
  if (age < 18) return 0.2;
  if (age < 60) return 0.1;
  if (age < 75) return 0.3;
  return 0.6; // ≥ 75
}

/**
 * Average clinical severity of matched tags, normalised to [0, 1].
 * Tags with unknown severity are assigned the mid-level severity of 3.
 * No tags → 0.0.
 *
 * The lexicon uses severity 1 (most critical) to 5 (least critical).
 * We invert and normalise: severity 1 → 1.0, severity 5 → 0.2.
 */
function extractTagSeverity(tags: string[]): number {
  if (tags.length === 0) return 0.0;
  const total = tags.reduce((sum, tag) => {
    const rawSeverity = TAG_SEVERITY[tag] ?? 3; // default to mid-level
    return sum + (6 - rawSeverity) / 5; // invert: 1→1.0, 5→0.2
  }, 0);
  return clamp(total / tags.length, 0, 1);
}

/**
 * Count of missing critical vitals (spO2, systolicBP, pulse) normalised to [0, 1].
 * 0 missing → 0.0, 1 → 0.333, 2 → 0.667, 3 → 1.0.
 */
function extractMissingCriticalVitals(clean: CleanIntake): number {
  let count = 0;
  if (clean.vitals.spO2 === undefined) count++;
  if (clean.vitals.bloodPressureSys === undefined) count++;
  if (clean.vitals.heartRate === undefined) count++;
  return count / 3;
}

/**
 * Known-conditions risk score [0, 1].
 * Accumulates weight from recognised high-risk keywords, capped at 1.0.
 */
function extractKnownConditionsRisk(conditions: string[] | undefined): number {
  if (!conditions || conditions.length === 0) return 0;
  const combined = conditions.map(c => c.toLowerCase()).join(' ');
  let total = 0;
  for (const { keywords, weight } of CONDITION_RISK_WEIGHTS) {
    if (keywords.some(kw => combined.includes(kw))) {
      total += weight;
    }
  }
  return clamp(total, 0, 1);
}

/**
 * Medication risk score [0, 1] based on medication count.
 * Scaled by number of medications: 0 → 0, 5+ → 0.8+.
 */
function extractMedicationRisk(medicines: string[] | undefined): number {
  if (!medicines || medicines.length === 0) return 0;
  // Weight: each medicine adds 0.2 risk up to 1.0 (5 or more = maximum)
  return clamp(medicines.length * 0.2, 0, 1);
}

// ---------------------------------------------------------------------------
// Feature vector assembly
// ---------------------------------------------------------------------------

type FeatureVector = {
  spO2Norm: number;
  systolicNorm: number;
  pulseNorm: number;
  tempNorm: number;
  ageRisk: number;
  tagSeverity: number;
  missingCriticalVitals: number;
  knownConditionsRisk: number;
  medicationRisk: number;
};

function extractFeatures(
  clean: CleanIntake,
  tags: string[],
  knownConditions: string[] | undefined,
  medicines: string[] | undefined,
): FeatureVector {
  return {
    spO2Norm: extractSpO2Norm(clean.vitals.spO2),
    systolicNorm: extractSystolicNorm(clean.vitals.bloodPressureSys),
    pulseNorm: extractPulseNorm(clean.vitals.heartRate),
    tempNorm: extractTempNorm(clean.vitals.temperatureC),
    ageRisk: extractAgeRisk(clean.age, clean.ageIsEstimated),
    tagSeverity: extractTagSeverity(tags),
    missingCriticalVitals: extractMissingCriticalVitals(clean),
    knownConditionsRisk: extractKnownConditionsRisk(knownConditions),
    medicationRisk: extractMedicationRisk(medicines),
  };
}

// ---------------------------------------------------------------------------
// Probability → AcuityPriority mapping
// ---------------------------------------------------------------------------

/**
 * Map a calibrated probability to a triage level using model.json thresholds.
 *
 * p ≥ l1          → Level 1 (Immediate / Resuscitation)
 * p ∈ [l2, l1)    → Level 2 (Emergency)
 * p ∈ [l3, l2)    → Level 3 (Urgent)   — includes the borderline band
 * p ∈ [0.05, l3)  → Level 4 (Semi-Urgent)
 * p < 0.05        → Level 5 (Non-Urgent)
 *
 * Note: the borderline band [borderlineLow, borderlineHigh] sits inside the
 * Level 3 range here and is used by abstain.ts, not by this mapping.
 */
function probabilityToLevel(p: number): 1 | 2 | 3 | 4 | 5 {
  if (p >= thresholds.l1) return 1;
  if (p >= thresholds.l2) return 2;
  if (p >= thresholds.l3) return 3;
  if (p >= 0.05) return 4;
  return 5;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Score a cleaned patient intake against the logistic-regression risk model.
 *
 * @param clean   - validated CleanIntake from sanitize.ts
 * @param tags    - matched SymptomTagId strings from the lexicon / Gemini
 * @param knownConditions - optional list of known medical conditions (raw strings)
 * @param medicines       - optional list of current medications (raw strings)
 * @returns ModelResult with probability, suggested level, and top-3 drivers
 */
export function scoreModel(
  clean: CleanIntake,
  tags: string[],
  knownConditions?: string[],
  medicines?: string[],
): ModelResult {
  // 1. Extract the 9-feature vector
  const features = extractFeatures(clean, tags, knownConditions, medicines);

  // 2. Compute log-odds: β₀ + Σ(βᵢ × fᵢ)
  let logOdds = intercept;
  const contributions: { key: string; raw: number }[] = [];

  for (const [key, feat] of Object.entries(features) as [keyof FeatureVector, number][]) {
    const coeff = coefficients[key] ?? 0;
    const contrib = coeff * feat;
    logOdds += contrib;
    contributions.push({ key, raw: contrib });
  }

  // 3. Sigmoid → calibrated probability (Req 5.2)
  const p = 1 / (1 + Math.exp(-logOdds));
  const emergencyProbability = clamp(p, 0, 1);

  // 4. Map probability to AcuityPriority level (Req 5.3, 5.4)
  const suggestedLevel = probabilityToLevel(emergencyProbability);

  // 5. Build top-3 drivers sorted by |contribution| descending (Req 5.5)
  const sortedContribs = contributions
    .slice()
    .sort((a, b) => Math.abs(b.raw) - Math.abs(a.raw))
    .slice(0, 3);

  const drivers: ModelDriver[] = sortedContribs.map(({ key, raw }) => ({
    featureKey: key,
    label: featureLabels[key] ?? key,
    contribution: raw,
    direction: raw >= 0 ? 'up' : 'down',
  }));

  return {
    emergencyProbability,
    suggestedLevel,
    drivers,
  };
}
