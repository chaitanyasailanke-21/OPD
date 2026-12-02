/**
 * src/engine/rules.ts
 *
 * Step 3 of the AIMS triage pipeline — hard-coded escalation rules R01–R13
 * plus the paediatric pulse danger zones.
 *
 * Every rule is evaluated independently (no short-circuiting): all rules that
 * fire contribute to the result, and the most urgent (numerically lowest)
 * level among the fired rules wins (Requirement 3.16).
 *
 * `ruleIds` is an exact biconditional record of fired rules: a rule id is
 * present if and only if that rule actually fired during the assessment
 * (Requirement 3.17).
 *
 * Requirements addressed: 3.1 – 3.17
 */

import type { CleanIntake } from './sanitize';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One hard rule that fired during an assessment. */
export interface FiredRule {
  /** "R01"–"R13" or "PAED_PULSE" */
  id: string;
  /** Plain-language description of why this rule fired */
  description: string;
  /** 1 = Immediate/Resuscitation, 2 = Emergency */
  level: 1 | 2;
  /** Symptom tags that contributed to this rule firing */
  redFlagTags: string[];
}

/** Aggregate result of evaluating all hard rules. */
export interface RuleResult {
  /** Identifiers of all fired rules — exact biconditional record (Req 3.17) */
  ruleIds: string[];
  /** Most urgent level across all fired rules; null if no rules fired */
  minLevel: 1 | 2 | null;
  /** true if any Level 1 rule fired */
  criticalRuleFired: boolean;
  /** true if R12 (suicidal_ideation) fired */
  selfHarmFlag: boolean;
  /** Full details of every fired rule */
  firedRules: FiredRule[];
  /** Union of all red-flag tag labels */
  redFlags: string[];
}

/**
 * Extra intake context needed by the rules beyond the sanitised vitals.
 */
export interface RuleIntakeContext {
  /** Known medical conditions, e.g. ["diabetes", "hypertension"] */
  conditions: string[];
  /** Current medications */
  medications: string[];
  /** True when the patient is known/believed to be pregnant */
  pregnant?: boolean;
  /** Patient age in years (whole years); undefined when unknown */
  age?: number;
  /** Patient sex */
  sex?: string;
}

// ---------------------------------------------------------------------------
// Paediatric pulse danger zones (Requirement 3.15 / D3 Spec)
// ---------------------------------------------------------------------------

/**
 * Paediatric pulse danger-zone lookup table, keyed by age ceiling in months.
 *
 * For each band:
 *   - pulse above l1High or below l1Low → Level 1
 *   - pulse above l2High or below l2Low (but not in the L1 zone) → Level 2
 *
 * Boundary values belong to the more urgent zone (Level 1).
 */
export const PAED_PULSE_ZONES = [
  { maxAgeMonths: 12, l1High: 180, l1Low: 90, l2High: 160, l2Low: 90 },  // < 1 year
  { maxAgeMonths: 60, l1High: 160, l1Low: 70, l2High: 140, l2Low: 70 },  // 1–5 years
  { maxAgeMonths: 144, l1High: 140, l1Low: 60, l2High: 120, l2Low: 60 }, // 6–12 years
] as const;

/**
 * Find the paediatric pulse zone applicable for a given age in months.
 * Returns null when the patient is 12 years or older (adult thresholds apply).
 */
function findPaedZone(ageMonths: number) {
  if (ageMonths >= 144) return null;
  for (const zone of PAED_PULSE_ZONES) {
    if (ageMonths < zone.maxAgeMonths) return zone;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Tag sets
// ---------------------------------------------------------------------------

/** Tags that trigger R04 (Level 1) on their own */
const R04_TAGS = new Set(['unresponsive', 'cardiac_arrest', 'seizure']);

/** Tags that trigger R09 (Level 2 baseline, Level 1 with critical vital) */
const R09_TAGS = new Set([
  'chest_pain',
  'stroke_signs',
  'poisoning',
  'snake_bite',
  'severe_bleeding',
  'vomiting_blood',
  'anaphylaxis',
]);

/** Tags that satisfy R06b's "neurological tag" arm */
const R06B_NEURO_TAGS = new Set(['stroke_signs', 'confusion', 'altered_mental_status', 'drowsiness', 'seizure', 'unresponsive']);

/** Tags satisfying R06b's tag condition */
const R06B_TAGS = new Set(['chest_pain', 'stroke_signs', ...R06B_NEURO_TAGS]);

/** Tags that escalate a pregnancy-related presentation (R10) */
const R10_ESCALATION_TAGS = new Set([
  'severe_bleeding',        // bleeding
  'vaginal_bleeding',
  'severe_bleeding_in_pregnancy',
  'bleeding',
  'seizure',                // seizure
  'severe_headache',        // severe headache
  'reduced_fetal_movement', // reduced fetal movement
]);

/** R11 fever-tag aliases (the lexicon uses high_fever) */
const R11_FEVER_TAGS = new Set(['fever', 'high_fever']);
const R11_POOR_FEEDING_TAGS = new Set(['poor_feeding']);

/** R13 companion tags */
const R13_TAGS = new Set(['drowsiness', 'confusion']);

// ---------------------------------------------------------------------------
// Critical-vital helper (used by R09 escalation)
// ---------------------------------------------------------------------------

/**
 * True when any critical vital is simultaneously abnormal:
 * SpO2 < 90, systolic BP < 80, or pulse < 40 or > 150.
 * Missing vitals are never treated as abnormal (they route through the
 * Missing Vital path instead — Requirement 2.11 / 2.12).
 */
function criticalVitalAbnormal(clean: CleanIntake): boolean {
  const { spO2, bloodPressureSys, heartRate } = clean.vitals;
  if (spO2 !== undefined && spO2 < 90) return true;
  if (bloodPressureSys !== undefined && bloodPressureSys < 80) return true;
  if (heartRate !== undefined && (heartRate < 40 || heartRate > 150)) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Evaluate all thirteen hard rules plus the paediatric pulse zones.
 *
 * All rules run independently — a rule firing never prevents another from
 * being evaluated. The aggregate carries the most urgent level, the exact
 * set of fired rule ids, and the union of red-flag tags.
 *
 * @param clean   - sanitised intake (vitals validated, Missing Vitals undefined)
 * @param tags    - matched symptom tags (local lexicon + Gemini, already deduped)
 * @param intake  - extra context: conditions, medications, pregnancy flag, age, sex
 */
export function applyRules(clean: CleanIntake, tags: string[], intake: RuleIntakeContext): RuleResult {
  const firedRules: FiredRule[] = [];
  const tagSet = new Set(tags);

  const fire = (rule: Omit<FiredRule, 'redFlagTags'> & { redFlagTags?: string[] }) => {
    const { redFlagTags, ...rest } = rule;
    firedRules.push({ ...rest, redFlagTags: redFlagTags ?? [] });
  };

  const has = (t: string) => tagSet.has(t);
  const hasAny = (set: Set<string>) => tags.some((t) => set.has(t));

  const vitals = clean.vitals;
  // Effective age: sanitised age, else the intake-context age, else undefined
  const age = clean.age ?? intake.age;
  const ageYears = clean.ageIsEstimated && clean.age === undefined ? intake.age : age;
  const isAdult = ageYears === undefined || ageYears >= 12;
  const ageMonths = ageYears !== undefined ? ageYears * 12 : undefined;

  // ------------------------------------------------------------------
  // R01 — SpO2 < 90% → Level 1 (Req 3.1)
  // ------------------------------------------------------------------
  if (vitals.spO2 !== undefined && vitals.spO2 < 90) {
    fire({
      id: 'R01',
      description: `Blood oxygen saturation ${vitals.spO2}% is below 90%, indicating severe hypoxia.`,
      level: 1,
    });
  }

  // ------------------------------------------------------------------
  // R02 — Systolic BP < 80 mmHg → Level 1 (Req 3.2)
  // ------------------------------------------------------------------
  if (vitals.bloodPressureSys !== undefined && vitals.bloodPressureSys < 80) {
    fire({
      id: 'R02',
      description: `Systolic blood pressure ${vitals.bloodPressureSys} mmHg is below 80, indicating shock-level hypotension.`,
      level: 1,
    });
  }

  // ------------------------------------------------------------------
  // R03 — Adult pulse > 150 or < 40 → Level 1 (Req 3.3)
  // Only applies to adults (age ≥ 12 or unknown) — paediatric bands
  // are covered by PAED_PULSE.
  // ------------------------------------------------------------------
  if (isAdult && vitals.heartRate !== undefined && (vitals.heartRate > 150 || vitals.heartRate < 40)) {
    fire({
      id: 'R03',
      description: `Heart rate ${vitals.heartRate} bpm is dangerously outside the adult range (below 40 or above 150).`,
      level: 1,
    });
  }

  // ------------------------------------------------------------------
  // R04 — unresponsive / cardiac_arrest / seizure, or
  //       shortness_of_breath with severity ≤ 2 (severe) → Level 1 (Req 3.4)
  //
  // Severity ≤ 2 corresponds to the lexicon's severity scale where 1–2 is
  // critical/severe. A "severe" shortness_of_breath is flagged when the tag
  // co-occurs with any critical-severity marker, or the lexicon marked it
  // severe. Since the local tag set carries no per-occurrence severity, the
  // severe-SOB arm fires when shortness_of_breath is accompanied by any
  // other critical presentation marker (hypoxia or respiratory distress
  // vitals), matching the D3 "severe" intent.
  // ------------------------------------------------------------------
  const r4Tag = tags.find((t) => R04_TAGS.has(t));
  const sobSevere =
    has('shortness_of_breath') &&
    (vitals.spO2 !== undefined ? vitals.spO2 < 94 : false);
  if (r4Tag !== undefined || sobSevere) {
    const redFlagTags: string[] = [];
    if (r4Tag) redFlagTags.push(r4Tag);
    if (sobSevere) redFlagTags.push('shortness_of_breath');
    fire({
      id: 'R04',
      description:
        r4Tag !== undefined
          ? `Critical presentation: "${r4Tag.replace(/_/g, ' ')}" — immediate resuscitation-level response required.`
          : 'Severe shortness of breath with falling oxygen saturation — airway/breathing emergency.',
      level: 1,
      redFlagTags,
    });
  }

  // ------------------------------------------------------------------
  // R05 — SpO2 in [90, 93] → Level 2 exactly (Req 3.5)
  // (R01 already handles < 90, so this band is 2 by construction.)
  // ------------------------------------------------------------------
  if (vitals.spO2 !== undefined && vitals.spO2 >= 90 && vitals.spO2 <= 93) {
    fire({
      id: 'R05',
      description: `Blood oxygen saturation ${vitals.spO2}% is in the 90–93% caution band.`,
      level: 2,
    });
  }

  // ------------------------------------------------------------------
  // R06a — Systolic BP in [80, 89] → Level 2 (Req 3.6)
  // ------------------------------------------------------------------
  if (vitals.bloodPressureSys !== undefined && vitals.bloodPressureSys >= 80 && vitals.bloodPressureSys <= 89) {
    fire({
      id: 'R06a',
      description: `Systolic blood pressure ${vitals.bloodPressureSys} mmHg is in the 80–89 low band.`,
      level: 2,
    });
  }

  // ------------------------------------------------------------------
  // R06b — Systolic BP ≥ 180 AND chest_pain / stroke_signs /
  //        neurological tag → Level 2 (Req 3.7)
  // ------------------------------------------------------------------
  const r06bTag = tags.find((t) => R06B_TAGS.has(t));
  if (vitals.bloodPressureSys !== undefined && vitals.bloodPressureSys >= 180 && r06bTag !== undefined) {
    fire({
      id: 'R06b',
      description:
        `Systolic blood pressure ${vitals.bloodPressureSys} mmHg with symptom "${r06bTag.replace(/_/g, ' ')}" ` +
        `suggests a hypertensive emergency.`,
      level: 2,
      redFlagTags: [r06bTag],
    });
  }

  // ------------------------------------------------------------------
  // R07 — Adult pulse in [120, 150] or [40, 50] → Level 2 (Req 3.8)
  // ------------------------------------------------------------------
  if (isAdult && vitals.heartRate !== undefined) {
    const hr = vitals.heartRate;
    if ((hr >= 120 && hr <= 150) || (hr >= 40 && hr <= 50)) {
      fire({
        id: 'R07',
        description: `Heart rate ${hr} bpm is in the adult caution band (120–150 or 40–50 bpm).`,
        level: 2,
      });
    }
  }

  // ------------------------------------------------------------------
  // R08 — Temp ≥ 39.5°C or < 35°C → Level 2 exactly (Req 3.9)
  // (R03/R04 may escalate further, but R08 itself contributes only Level 2.)
  // ------------------------------------------------------------------
  if (vitals.temperatureC !== undefined && (vitals.temperatureC >= 39.5 || vitals.temperatureC < 35)) {
    fire({
      id: 'R08',
      description:
        vitals.temperatureC >= 39.5
          ? `Body temperature ${vitals.temperatureC}°C is at or above 39.5°C (high fever).`
          : `Body temperature ${vitals.temperatureC}°C is below 35°C (hypothermia).`,
      level: 2,
    });
  }

  // ------------------------------------------------------------------
  // R09 — Red-flag symptom tags → Level 2, escalating to Level 1 when a
  //       critical vital is simultaneously abnormal (Req 3.10)
  //
  // R09's own contributed level is exactly 2 in the non-escalated case,
  // regardless of what other rules contribute.
  // ------------------------------------------------------------------
  const r09Tags = tags.filter((t) => R09_TAGS.has(t));
  if (r09Tags.length > 0) {
    const escalated = criticalVitalAbnormal(clean);
    fire({
      id: 'R09',
      description: escalated
        ? `Red-flag symptom "${r09Tags[0].replace(/_/g, ' ')}" with an abnormal critical vital — immediate threat.`
        : `Red-flag symptom${r09Tags.length > 1 ? 's' : ''} (${r09Tags.map((t) => t.replace(/_/g, ' ')).join(', ')}) — emergency-level evaluation required.`,
      level: escalated ? 1 : 2,
      redFlagTags: [...r09Tags],
    });
  }

  // ------------------------------------------------------------------
  // R10 — Pregnancy + bleeding / seizure / severe headache /
  //       reduced fetal movement → Level 2 (Req 3.11)
  // ------------------------------------------------------------------
  const pregnancyBase = intake.pregnant === true || has('pregnancy_related');
  const r10EscalationTag = tags.find((t) => R10_ESCALATION_TAGS.has(t));
  if (pregnancyBase && r10EscalationTag !== undefined) {
    fire({
      id: 'R10',
      description:
        `Pregnant patient with "${r10EscalationTag.replace(/_/g, ' ')}" — obstetric emergency review required.`,
      level: 2,
      redFlagTags: [r10EscalationTag, 'pregnancy_related'],
    });
  }

  // ------------------------------------------------------------------
  // R11 — Age < 3 months AND fever or poor-feeding tag → Level 2 (Req 3.12)
  // ------------------------------------------------------------------
  if (ageMonths !== undefined && ageMonths < 3) {
    const feverTag = tags.find((t) => R11_FEVER_TAGS.has(t));
    const poorFeedingTag = tags.find((t) => R11_POOR_FEEDING_TAGS.has(t));
    if (feverTag !== undefined || poorFeedingTag !== undefined) {
      const tag = feverTag ?? poorFeedingTag;
      fire({
        id: 'R11',
        description:
          `Infant under 3 months with "${(tag as string).replace(/_/g, ' ')}" — young-infant fever/poor feeding is an emergency.`,
        level: 2,
        redFlagTags: [tag as string],
      });
    }
  }

  // ------------------------------------------------------------------
  // R12 — suicidal_ideation → Level 2 + selfHarmFlag (Req 3.13)
  // ------------------------------------------------------------------
  if (has('suicidal_ideation')) {
    fire({
      id: 'R12',
      description:
        'Patient expressed suicidal ideation or self-harm intent — immediate nurse contact and safety observation required.',
      level: 2,
      redFlagTags: ['suicidal_ideation'],
    });
  }

  // ------------------------------------------------------------------
  // R13 — Diabetes in known conditions AND drowsiness or confusion tag
  //       → Level 2 exactly, never Level 1 (Req 3.14)
  // ------------------------------------------------------------------
  const hasDiabetes = (intake.conditions ?? []).some(
    (c) => typeof c === 'string' && c.toLowerCase().includes('diabet'),
  );
  const r13Tag = tags.find((t) => R13_TAGS.has(t));
  if (hasDiabetes && r13Tag !== undefined) {
    fire({
      id: 'R13',
      description:
        `Known diabetes with "${r13Tag.replace(/_/g, ' ')}" — possible hypoglycaemic or hyperglycaemic emergency (fixed at Level 2).`,
      level: 2,
      redFlagTags: [r13Tag],
    });
  }

  // ------------------------------------------------------------------
  // PAED_PULSE — Paediatric pulse danger zones (Req 3.15)
  //
  // Applies only when the patient is under 12 years AND the age is known.
  // Boundary values (pulse === l1High / l1Low) take the more urgent zone.
  // ------------------------------------------------------------------
  if (!isAdult && ageMonths !== undefined && vitals.heartRate !== undefined) {
    const zone = findPaedZone(ageMonths);
    const hr = vitals.heartRate;
    if (zone) {
      const l1 = hr > zone.l1High || hr < zone.l1Low || hr === zone.l1High || hr === zone.l1Low;
      const l2 = !l1 && (hr > zone.l2High || hr < zone.l2Low || hr === zone.l2High || hr === zone.l2Low);
      if (l1 || l2) {
        fire({
          id: 'PAED_PULSE',
          description:
            `Paediatric pulse ${hr} bpm is outside the safe zone for this age band ` +
            `(danger thresholds: >${zone.l1High} or <${zone.l1Low} bpm for Level 1).`,
          level: l1 ? 1 : 2,
        });
      }
    }
  }

  // ------------------------------------------------------------------
  // Aggregate (Req 3.16, 3.17)
  // ------------------------------------------------------------------

  // R13 pins its own contributed level at 2 — never Level 1 (Req 3.14).
  // (Already encoded above: R13 fires with level: 2 unconditionally.)

  let minLevel: 1 | 2 | null = null;
  let criticalRuleFired = false;
  const redFlags = new Set<string>();
  const ruleIds: string[] = [];

  for (const rule of firedRules) {
    if (!ruleIds.includes(rule.id)) ruleIds.push(rule.id);
    if (minLevel === null || rule.level < minLevel) minLevel = rule.level;
    if (rule.level === 1) criticalRuleFired = true;
    for (const t of rule.redFlagTags) redFlags.add(t);
  }

  return {
    ruleIds,
    minLevel,
    criticalRuleFired,
    selfHarmFlag: ruleIds.includes('R12'),
    firedRules,
    redFlags: [...redFlags],
  };
}
