/**
 * src/engine/abstain.ts
 *
 * Step 5 of the AIMS triage pipeline — abstention decision logic.
 *
 * Responsibilities:
 *  - Short-circuit immediately when a Level 1 hard rule has fired (always return
 *    finalLevel 1, abstain=false — no further checks)
 *  - Evaluate four abstention triggers in priority order and return an effective
 *    Level 2 for any case the engine cannot confidently resolve
 *  - When not abstaining, enforce the escalate-only constraint by returning
 *    min(ruleLevel, modelLevel) as the final level
 *
 * Requirements addressed: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 10.1
 */

import type { CleanIntake } from './sanitize';
import type { RuleResult } from './rules';
import type { ModelResult } from './score';

// ---------------------------------------------------------------------------
// Public interfaces
// ---------------------------------------------------------------------------

/**
 * Output of decide().
 *
 * When `abstain` is false and `finalLevel` is null, the caller should treat the
 * result as indeterminate (this should not occur in practice because the model
 * always returns a suggestedLevel and the fallback is Level 3).
 */
export interface DecisionResult {
  /**
   * Effective triage priority for this patient.
   * - Always 1 when a Level 1 hard rule fired.
   * - Always 2 when abstaining.
   * - Otherwise: min(ruleResult.minLevel, modelResult.suggestedLevel).
   * - null only if something structurally impossible has occurred (guarded in decide()).
   */
  finalLevel: 1 | 2 | 3 | 4 | 5 | null;

  /** True when any abstention condition was triggered. */
  abstain: boolean;

  /**
   * Internal reason code for the abstention trigger.
   * null when not abstaining.
   *
   * Values:
   *   "empty_complaint"       — complaint text too short (< 3 chars after trim)
   *   "missing_vitals_no_tags" — all three critical vitals missing + no symptom tags
   *   "borderline_probability" — model probability in the borderline band [0.25, 0.60]
   *   "rule_model_disagreement" — hard rules Level 1/2 but model says Level 4/5
   */
  abstainReason:
    | 'empty_complaint'
    | 'missing_vitals_no_tags'
    | 'borderline_probability'
    | 'rule_model_disagreement'
    | null;

  /**
   * Plain-language nurse-facing headline explaining the abstention.
   * null when not abstaining.
   */
  abstainHeadline: string | null;
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

/**
 * Build an abstained DecisionResult with a consistent shape.
 */
function abstain(
  reason: NonNullable<DecisionResult['abstainReason']>,
  headline: string,
): DecisionResult {
  return {
    finalLevel: 2, // Req 7.5 — abstained patients treated as Level 2
    abstain: true,
    abstainReason: reason,
    abstainHeadline: headline,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Make the abstention / final-level decision for a triage assessment.
 *
 * Priority order (earlier conditions short-circuit later ones):
 *   1. Level 1 hard rule fired → finalLevel=1, abstain=false (Req 7.1 / 10.1)
 *   2. Complaint text too short (< 3 chars) → abstain (Req 7.2)
 *   3. All critical vitals missing AND no symptom tags → abstain (Req 7.1)
 *   4. Model probability in borderline band [0.25, 0.60] → abstain (Req 7.3)
 *   5. Hard rules Level 1/2 but model Level 4/5 → abstain (Req 7.4)
 *   6. Otherwise → escalate-only final level, no abstention
 *
 * @param params.clean          - validated CleanIntake (vitals already sanitised)
 * @param params.ruleResult     - output of applyRules()
 * @param params.modelResult    - output of scoreModel()
 * @param params.complaintText  - raw complaint string from the Intake (pre-trim is fine)
 * @param params.tags           - matched symptom tags (local lexicon ∪ Gemini)
 */
export function decide(params: {
  clean: CleanIntake;
  ruleResult: RuleResult;
  modelResult: ModelResult;
  complaintText: string;
  tags: string[];
}): DecisionResult {
  const { clean, ruleResult, modelResult, complaintText, tags } = params;

  // ------------------------------------------------------------------
  // Guard 0: Level 1 hard rule — always bypasses ALL abstention logic.
  // The safety invariant (Req 10.1) overrides everything else.
  // ------------------------------------------------------------------
  if (ruleResult.criticalRuleFired) {
    return {
      finalLevel: 1,
      abstain: false,
      abstainReason: null,
      abstainHeadline: null,
    };
  }

  // ------------------------------------------------------------------
  // Trigger 1: Complaint text too short (Req 7.2)
  // Cannot perform meaningful assessment without an intelligible complaint.
  // ------------------------------------------------------------------
  if (complaintText.trim().length < 3) {
    return abstain(
      'empty_complaint',
      'Cannot assess. Complaint not understood. Nurse to ask again.',
    );
  }

  // ------------------------------------------------------------------
  // Trigger 2: All three critical vitals missing AND no symptom tags (Req 7.1)
  // The engine has no reliable signal from either the physiological or the
  // symptom domain — cannot produce a confident level.
  // ------------------------------------------------------------------
  const { spO2, bloodPressureSys, heartRate } = clean.vitals;
  const allCriticalMissing =
    spO2 === undefined && bloodPressureSys === undefined && heartRate === undefined;

  if (allCriticalMissing && tags.length === 0) {
    return abstain(
      'missing_vitals_no_tags',
      'Cannot assess. Send to nurse now. Vitals incomplete.',
    );
  }

  // ------------------------------------------------------------------
  // Trigger 3: Borderline model probability [0.25, 0.60] (Req 7.3)
  // The model is not confident enough in either direction to assign a level.
  // Note: criticalRuleFired was already excluded by Guard 0 above, so this
  // block only runs when no Level 1 rule fired.
  // ------------------------------------------------------------------
  const { emergencyProbability } = modelResult;
  if (emergencyProbability >= 0.25 && emergencyProbability <= 0.60) {
    return abstain(
      'borderline_probability',
      'Cannot assess. Borderline. Nurse review now.',
    );
  }

  // ------------------------------------------------------------------
  // Trigger 4: Rule–model disagreement (Req 7.4)
  // Hard rules indicate high urgency (Level 1 or 2) but the model predicts
  // a very low risk (Level 4 or 5) — the signals are irreconcilably conflicting.
  // Level 1 criticalRuleFired is already handled; here we catch Level 2 disagreement.
  // ------------------------------------------------------------------
  const ruleLevel = ruleResult.minLevel;
  const modelLevel = modelResult.suggestedLevel;

  if (
    ruleLevel !== null &&
    (ruleLevel === 1 || ruleLevel === 2) &&
    (modelLevel === 4 || modelLevel === 5)
  ) {
    return abstain(
      'rule_model_disagreement',
      'Conflicting signals. Nurse review now.',
    );
  }

  // ------------------------------------------------------------------
  // No abstention — apply escalate-only constraint (Req 5.3, 5.4, 10.3).
  //
  // finalLevel = min(ruleLevel, modelLevel):
  //   - If rules fired: take the most urgent of rule and model levels.
  //   - If no rules fired: use the model level alone.
  //   - Fallback to Level 3 when neither source provides a level (should
  //     not occur because scoreModel always returns a suggestedLevel).
  // ------------------------------------------------------------------
  let finalLevel: 1 | 2 | 3 | 4 | 5;

  if (ruleLevel !== null) {
    // Both sources available — escalate-only: take the numerically lower (more urgent) level
    finalLevel = (Math.min(ruleLevel, modelLevel) as 1 | 2 | 3 | 4 | 5);
  } else {
    // No hard rule fired — model level is the sole source
    finalLevel = modelLevel;
  }

  return {
    finalLevel,
    abstain: false,
    abstainReason: null,
    abstainHeadline: null,
  };
}
