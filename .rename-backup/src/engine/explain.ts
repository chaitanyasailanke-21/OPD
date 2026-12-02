/**
 * src/engine/explain.ts
 *
 * Step 6 of the AIMS triage pipeline — explanation assembly and department routing.
 *
 * Responsibilities:
 *  - Route the patient to the correct AIMS department using a priority-ordered
 *    decision chain (Level 1/2 override → tag map → age → model driver → default)
 *  - Compute an uncertainty score (0–100) from missing vitals, probability
 *    distance from certainty, Fahrenheit suspicion, and abstention
 *  - Assemble the full ExplainOutput from every pipeline stage's intermediate results
 *  - Enforce Requirement 8.1: throw if plainReasons would be empty despite fired rules
 *  - Attach the fixed clinical advisory notice to every result (Req 8.8, 10.4)
 *
 * Requirements addressed: 6.1, 6.2, 6.3, 6.4, 8.1–8.8, 10.4
 */

import type { CleanIntake } from './sanitize';
import type { RuleResult } from './rules';
import type { ModelDriver, ModelResult } from './score';

// ---------------------------------------------------------------------------
// Re-exported types
// ---------------------------------------------------------------------------

export type { ModelDriver };

/**
 * The ten real AIMS departments valid for patient routing (Req 6.3).
 */
export type AimsDepartment =
  | 'Emergency'
  | 'Cardiology'
  | 'General Medicine'
  | 'Pulmonology'
  | 'Obstetrics & Gynaecology'
  | 'Paediatrics'
  | 'Orthopaedics'
  | 'Dermatology'
  | 'Ophthalmology'
  | 'ENT';

/**
 * Minimal DecisionResult shape needed by this module.
 * The full type is defined in abstain.ts; we reference only what we need here
 * to avoid a circular dependency.
 */
export interface DecisionResult {
  finalLevel: 1 | 2 | 3 | 4 | 5;
  abstain: boolean;
  abstainReason: string | null;
}

/**
 * Complete explanation output assembled by buildExplanation().
 */
export interface ExplainOutput {
  /** Routed AIMS department (Req 6.3) */
  department: AimsDepartment;
  /** Plain-language justification for the routing decision (Req 6.4) */
  routingReason: string;
  /** One sentence per fired hard rule (Req 8.1) */
  plainReasons: string[];
  /** SymptomTagIds that triggered at least one hard rule (Req 8.2) */
  redFlags: string[];
  /** All sanitisation warnings accumulated during this assessment (Req 8.3) */
  warnings: string[];
  /** All tags matched by the local lexicon (Req 8.4) */
  matchedSymptomTags: string[];
  /** Tags contributed solely by Gemini, empty when Gemini is not used (Req 8.5) */
  geminiExtraTags: string[];
  /** Top-3 feature drivers from the risk model (Req 8.6) */
  drivers: ModelDriver[];
  /** Engine confidence expressed as 0–100; higher = more uncertain (Req 8.7) */
  uncertaintyScore: number;
  /** Plain-language explanation of the uncertainty score (Req 8.7) */
  uncertaintyRationale: string;
  /** True when R12 (suicidal_ideation) fired — nurse-contact required (Req 3.13) */
  selfHarmFlag: boolean;
  /**
   * Fixed advisory notice reminding reviewers that all clinical decisions
   * must be made by qualified staff (Req 8.8, 10.4).
   */
  clinicalAdvisoryNotice: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Fixed clinical advisory notice attached to every TriageResult (Req 8.8, 10.4).
 */
export const CLINICAL_ADVISORY_NOTICE =
  'This triage result is advisory only. All clinical decisions must be made by qualified medical staff.';

/**
 * Tag-to-department lookup table (Req 6.1).
 * First matching tag wins and is final — cannot be overridden by the model.
 * Emergency-level tags are absent here because Level 1/2 override in step 1
 * always routes to Emergency before this table is ever consulted.
 */
const TAG_DEPT_MAP: Record<string, AimsDepartment> = {
  // Cardiology
  chest_pain: 'Cardiology',
  palpitations: 'Cardiology',

  // Pulmonology
  shortness_of_breath: 'Pulmonology',
  wheezing_asthma: 'Pulmonology',

  // Obstetrics & Gynaecology
  pregnancy_related: 'Obstetrics & Gynaecology',
  reduced_fetal_movement: 'Obstetrics & Gynaecology',

  // Orthopaedics
  trauma_injury: 'Orthopaedics',

  // Dermatology
  rash_allergy: 'Dermatology',

  // Ophthalmology
  eye_symptoms: 'Ophthalmology',

  // ENT
  ear_nose_throat: 'ENT',
};

/**
 * Best-effort mapping from model feature-driver keys to AIMS departments.
 * Used only when no tag match and no age override applies (priority step 4).
 */
const DRIVER_DEPT_MAP: Partial<Record<string, AimsDepartment>> = {
  spO2Norm: 'Pulmonology',
  systolicNorm: 'Emergency',
  pulseNorm: 'Cardiology',
  tempNorm: 'General Medicine',
  tagSeverity: 'Emergency',
};

// ---------------------------------------------------------------------------
// Public: routeDepartment
// ---------------------------------------------------------------------------

/**
 * Determine the AIMS department for a triaged patient.
 *
 * Priority order (Req 6.1, 6.2):
 *  1. Level 1, Level 2, or abstained → Emergency (unconditional)
 *  2. TAG_DEPT_MAP first match → that department (final)
 *  3. age < 16 AND level ≤ 4 → Paediatrics
 *  4. topDriverKey → DRIVER_DEPT_MAP best-effort
 *  5. Default → General Medicine
 *
 * @param params.level        - effective AcuityPriority (1–5) or null when no rules fired
 * @param params.abstained    - true when the abstention module declared abstention
 * @param params.tags         - full set of active symptom tags
 * @param params.age          - patient age in years (undefined when unknown)
 * @param params.topDriverKey - featureKey of the model's top contributor (optional)
 */
export function routeDepartment(params: {
  level: number | null;
  abstained: boolean;
  tags: string[];
  age?: number;
  topDriverKey?: string;
}): { department: AimsDepartment; reason: string } {
  const { level, abstained, tags, age, topDriverKey } = params;

  // ------------------------------------------------------------------
  // Step 1 — Level 1/2 or abstention → Emergency (Req 6.2)
  // ------------------------------------------------------------------
  if (abstained || level === 1 || level === 2) {
    const reason = abstained
      ? 'Abstention: insufficient data for confident level assignment — patient routed to Emergency for nurse review.'
      : `Level ${level} priority — all Level 1/2 patients are routed to Emergency.`;
    return { department: 'Emergency', reason };
  }

  // ------------------------------------------------------------------
  // Step 2 — Tag-to-department table (first match, final) (Req 6.1)
  //
  // shortness_of_breath carries a cardiac-context split: when it co-occurs
  // with chest_pain / palpitations the presentation is likely cardiac
  // (→ Cardiology); on its own it is respiratory (→ Pulmonology).
  // ------------------------------------------------------------------
  const hasCardiacContext = tags.includes('chest_pain') || tags.includes('palpitations');
  for (const tag of tags) {
    let dept: AimsDepartment | undefined = TAG_DEPT_MAP[tag];
    if (tag === 'shortness_of_breath' && hasCardiacContext) {
      dept = 'Cardiology';
    }
    if (dept !== undefined) {
      const extra = tag === 'shortness_of_breath' && hasCardiacContext ? ' (with cardiac symptom context)' : '';
      return {
        department: dept,
        reason: `Symptom tag "${tag.replace(/_/g, ' ')}"${extra} matched the ${dept} routing rule.`,
      };
    }
  }

  // ------------------------------------------------------------------
  // Step 3 — Paediatric age override (Req 6.1 step 4)
  // ------------------------------------------------------------------
  if (age !== undefined && age < 16 && (level === null || level <= 4)) {
    return {
      department: 'Paediatrics',
      reason: `Patient age ${age} years — paediatric patients (under 16) with Level ≤ 4 priority are routed to Paediatrics.`,
    };
  }

  // ------------------------------------------------------------------
  // Step 4 — Top model driver mapping (best-effort) (Req 6.1 step 5)
  // ------------------------------------------------------------------
  if (topDriverKey !== undefined) {
    const dept = DRIVER_DEPT_MAP[topDriverKey];
    if (dept !== undefined) {
      return {
        department: dept,
        reason: `Top risk model driver "${topDriverKey}" suggested routing to ${dept}.`,
      };
    }
  }

  // ------------------------------------------------------------------
  // Step 5 — Default (Req 6.1 step 6)
  // ------------------------------------------------------------------
  return {
    department: 'General Medicine',
    reason: 'No specific tag or age rule matched — defaulting to General Medicine.',
  };
}

// ---------------------------------------------------------------------------
// Public: computeUncertainty
// ---------------------------------------------------------------------------

/**
 * Compute an uncertainty score (0–100) and a plain-language rationale.
 *
 * Contributing factors (each additive, capped at 100 total):
 *  - Base score:                            10
 *  - Each missing vital:                   +10 per vital
 *  - Fahrenheit-suspect temperature flag:  +20
 *  - Abstention declared:                  +25
 *  - Borderline probability [0.25, 0.60]:  +20
 *  - Probability distance from certainty:  +0–10 (probability near 0.5 adds max 10)
 *
 * @param params.clean                - sanitised CleanIntake
 * @param params.emergencyProbability - calibrated probability from score.ts
 * @param params.abstained            - true when abstention was declared
 * @param params.missingVitalsCount   - number of missing vitals (can be derived from clean)
 */
export function computeUncertainty(params: {
  clean: CleanIntake;
  emergencyProbability: number;
  abstained: boolean;
  missingVitalsCount: number;
}): { score: number; rationale: string } {
  const { clean, emergencyProbability, abstained, missingVitalsCount } = params;

  const reasons: string[] = [];
  let score = 10; // baseline

  // Missing vitals contribution
  if (missingVitalsCount > 0) {
    score += missingVitalsCount * 10;
    reasons.push(
      `${missingVitalsCount} vital sign${missingVitalsCount > 1 ? 's' : ''} could not be validated`,
    );
  }

  // Fahrenheit-suspect temperature flag
  if (clean.fahrenheitSuspect !== null) {
    score += 20;
    reasons.push(
      `temperature value ${clean.fahrenheitSuspect.enteredValue} may have been entered in Fahrenheit`,
    );
  }

  // Abstention
  if (abstained) {
    score += 25;
    reasons.push('engine could not reach a confident level assignment');
  }

  // Borderline probability band [0.25, 0.60]
  const borderline = emergencyProbability >= 0.25 && emergencyProbability <= 0.60;
  if (borderline) {
    score += 20;
    reasons.push(
      `model probability ${(emergencyProbability * 100).toFixed(0)}% is in the borderline range`,
    );
  }

  // Probability distance from certainty (0 or 1) — max +10
  // Distance from the nearest certain end: min(p, 1-p) → 0 at extremes, 0.5 at midpoint
  const distFromCertainty = Math.min(emergencyProbability, 1 - emergencyProbability);
  const probContribution = Math.round(distFromCertainty * 20); // 0.5 → +10
  if (probContribution > 0 && !borderline) {
    // Only add this when the borderline penalty didn't already cover it
    score += probContribution;
  }

  const finalScore = Math.min(100, score);

  const rationale =
    reasons.length > 0
      ? `Uncertainty driven by: ${reasons.join('; ')}.`
      : 'No significant uncertainty factors detected.';

  return { score: finalScore, rationale };
}

// ---------------------------------------------------------------------------
// Public: buildExplanation
// ---------------------------------------------------------------------------

/**
 * Assemble the full ExplainOutput from all pipeline stages.
 *
 * Throws if `plainReasons` would be empty while hard rules have fired — this
 * blocks the TriageResult from being released to clinicians (Req 8.1).
 *
 * @param params.clean        - sanitised CleanIntake
 * @param params.ruleResult   - output of applyRules()
 * @param params.modelResult  - output of scoreModel()
 * @param params.decision     - output of decide()
 * @param params.tags         - full active tag array (local ∪ Gemini)
 * @param params.localTags    - tags matched by the local lexicon only
 * @param params.geminiTags   - tags contributed solely by Gemini
 */
export function buildExplanation(params: {
  clean: CleanIntake;
  ruleResult: RuleResult;
  modelResult: ModelResult;
  decision: DecisionResult;
  tags: string[];
  localTags: string[];
  geminiTags: string[];
}): ExplainOutput {
  const { clean, ruleResult, modelResult, decision, tags, localTags, geminiTags } = params;

  // ------------------------------------------------------------------
  // 1. plainReasons — one sentence per fired rule (Req 8.1)
  // ------------------------------------------------------------------
  const plainReasons: string[] = ruleResult.firedRules.map((r) => r.description);

  // Safety invariant: plainReasons must not be empty when hard rules fired (Req 8.1)
  if (plainReasons.length === 0 && ruleResult.firedRules.length > 0) {
    throw new Error(
      '[explain.ts] plainReasons is empty despite hard rules having fired. ' +
        'TriageResult blocked — plainReasons generation failed for fired rules: ' +
        ruleResult.firedRules.map((r) => r.id).join(', '),
    );
  }

  // ------------------------------------------------------------------
  // 2. redFlags — union of all redFlagTags from fired rules (Req 8.2)
  // ------------------------------------------------------------------
  const redFlagSet = new Set<string>();
  for (const rule of ruleResult.firedRules) {
    for (const tag of rule.redFlagTags) {
      redFlagSet.add(tag);
    }
  }
  const redFlags = [...redFlagSet];

  // ------------------------------------------------------------------
  // 3. warnings — sanitisation warnings (Req 8.3)
  // ------------------------------------------------------------------
  const warnings = [...clean.warnings];

  // ------------------------------------------------------------------
  // 4 & 5. matchedSymptomTags + geminiExtraTags (Req 8.4, 8.5)
  // ------------------------------------------------------------------
  const matchedSymptomTags = [...localTags];
  const geminiExtraTags = [...geminiTags];

  // ------------------------------------------------------------------
  // 6. drivers — top-3 from model (Req 8.6)
  // ------------------------------------------------------------------
  const drivers = modelResult.drivers;

  // ------------------------------------------------------------------
  // 7. uncertainty score and rationale (Req 8.7)
  // ------------------------------------------------------------------
  const { score: uncertaintyScore, rationale: uncertaintyRationale } = computeUncertainty({
    clean,
    emergencyProbability: modelResult.emergencyProbability,
    abstained: decision.abstain,
    missingVitalsCount: clean.missingVitals.length,
  });

  // ------------------------------------------------------------------
  // 8. Department routing (Req 6.1–6.4)
  // ------------------------------------------------------------------
  const topDriverKey = drivers.length > 0 ? drivers[0].featureKey : undefined;
  const { department, reason: routingReason } = routeDepartment({
    level: decision.finalLevel,
    abstained: decision.abstain,
    tags,
    age: clean.age,
    topDriverKey,
  });

  // ------------------------------------------------------------------
  // 9. Advisory notice (Req 8.8, 10.4)
  // ------------------------------------------------------------------
  const clinicalAdvisoryNotice = CLINICAL_ADVISORY_NOTICE;

  return {
    department,
    routingReason,
    plainReasons,
    redFlags,
    warnings,
    matchedSymptomTags,
    geminiExtraTags,
    drivers,
    uncertaintyScore,
    uncertaintyRationale,
    selfHarmFlag: ruleResult.selfHarmFlag,
    clinicalAdvisoryNotice,
  };
}
