/**
 * src/engine/rules.test.ts
 *
 * Unit tests for the triage rules engine (applyRules) and the escalate-only
 * constraint in decide().
 *
 * Requirements addressed: 11.1, 11.4
 *
 * Run with:
 *   node --import tsx/esm --test src/engine/rules.test.ts
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { applyRules } from './rules.ts';
import type { RuleIntakeContext } from './rules.ts';
import type { CleanIntake } from './sanitize.ts';
import { decide } from './abstain.ts';
import type { ModelResult } from './score.ts';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Baseline adult CleanIntake with all vitals in the normal range. */
function baseline(): CleanIntake {
  return {
    age: 30,
    ageIsEstimated: false,
    sex: 'Female',
    vitals: {
      spO2: 98,
      heartRate: 80,
      bloodPressureSys: 120,
      bloodPressureDia: 80,
      temperatureC: 37.0,
    },
    fahrenheitSuspect: null,
    missingVitals: [],
    warnings: [],
  };
}

/** Baseline RuleIntakeContext — no comorbidities, no pregnancy. */
function baseContext(): RuleIntakeContext {
  return { conditions: [], medications: [] };
}

// ---------------------------------------------------------------------------
// R01 — SpO₂ < 90% → Level 1 (Req 3.1)
// ---------------------------------------------------------------------------

describe('R01 — SpO2 < 90%', () => {
  it('fires R01 at Level 1 when SpO2 is 85%', () => {
    const clean = baseline();
    clean.vitals.spO2 = 85;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R01'), 'R01 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });
});

// ---------------------------------------------------------------------------
// R02 — Systolic BP < 80 mmHg → Level 1 (Req 3.2)
// ---------------------------------------------------------------------------

describe('R02 — Systolic BP < 80', () => {
  it('fires R02 at Level 1 when systolic BP is 70 mmHg', () => {
    const clean = baseline();
    clean.vitals.bloodPressureSys = 70;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R02'), 'R02 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });
});

// ---------------------------------------------------------------------------
// R03 — Adult pulse > 150 or < 40 → Level 1 (Req 3.3)
// ---------------------------------------------------------------------------

describe('R03 — Adult pulse out of range', () => {
  it('fires R03 at Level 1 when heart rate is 160 bpm (adult)', () => {
    const clean = baseline();
    clean.vitals.heartRate = 160;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R03'), 'R03 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires R03 at Level 1 when heart rate is 35 bpm (adult)', () => {
    const clean = baseline();
    clean.vitals.heartRate = 35;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R03'), 'R03 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });
});

// ---------------------------------------------------------------------------
// R04 — unresponsive / cardiac_arrest / seizure, or severe SOB → Level 1 (Req 3.4)
// ---------------------------------------------------------------------------

describe('R04 — critical presentation tags', () => {
  it('fires R04 at Level 1 for "cardiac_arrest" tag', () => {
    const result = applyRules(baseline(), ['cardiac_arrest'], baseContext());
    assert.ok(result.ruleIds.includes('R04'), 'R04 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires R04 at Level 1 for "unresponsive" tag', () => {
    const result = applyRules(baseline(), ['unresponsive'], baseContext());
    assert.ok(result.ruleIds.includes('R04'), 'R04 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires R04 at Level 1 for "seizure" tag', () => {
    const result = applyRules(baseline(), ['seizure'], baseContext());
    assert.ok(result.ruleIds.includes('R04'), 'R04 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires R04 at Level 1 for severe shortness_of_breath with SpO2 < 94', () => {
    const clean = baseline();
    clean.vitals.spO2 = 92; // < 94 triggers the severe SOB arm
    const result = applyRules(clean, ['shortness_of_breath'], baseContext());
    assert.ok(result.ruleIds.includes('R04'), 'R04 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });
});

// ---------------------------------------------------------------------------
// R05 — SpO₂ in [90, 93] → Level 2 (Req 3.5)
// ---------------------------------------------------------------------------

describe('R05 — SpO2 caution band', () => {
  it('fires R05 at Level 2 when SpO2 is 91%', () => {
    const clean = baseline();
    clean.vitals.spO2 = 91;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R05'), 'R05 should be in ruleIds');
    // R05 itself contributes Level 2; no other rule should escalate here
    assert.ok(result.ruleIds.every(id => id !== 'R01'), 'R01 must not fire at 91%');
    assert.equal(result.minLevel, 2);
  });
});

// ---------------------------------------------------------------------------
// R06a — Systolic BP in [80, 89] → Level 2 (Req 3.6)
// ---------------------------------------------------------------------------

describe('R06a — Systolic BP low band', () => {
  it('fires R06a at Level 2 when systolic BP is 85 mmHg', () => {
    const clean = baseline();
    clean.vitals.bloodPressureSys = 85;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R06a'), 'R06a should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });
});

// ---------------------------------------------------------------------------
// R06b — Systolic BP ≥ 180 AND chest_pain / stroke_signs / neuro tag → Level 2 (Req 3.7)
// ---------------------------------------------------------------------------

describe('R06b — Hypertensive emergency', () => {
  it('fires R06b at Level 2 when systolic BP is 190 and chest_pain is present', () => {
    const clean = baseline();
    clean.vitals.bloodPressureSys = 190;
    const result = applyRules(clean, ['chest_pain'], baseContext());
    assert.ok(result.ruleIds.includes('R06b'), 'R06b should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  it('fires R06b at Level 2 when systolic BP is 200 and stroke_signs is present', () => {
    const clean = baseline();
    clean.vitals.bloodPressureSys = 200;
    const result = applyRules(clean, ['stroke_signs'], baseContext());
    assert.ok(result.ruleIds.includes('R06b'), 'R06b should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });
});

// ---------------------------------------------------------------------------
// R07 — Adult pulse in [120, 150] or [40, 50] → Level 2 (Req 3.8)
// ---------------------------------------------------------------------------

describe('R07 — Adult pulse caution band', () => {
  it('fires R07 at Level 2 when heart rate is 130 bpm (high band)', () => {
    const clean = baseline();
    clean.vitals.heartRate = 130;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R07'), 'R07 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  it('fires R07 at Level 2 when heart rate is 45 bpm (low band)', () => {
    const clean = baseline();
    clean.vitals.heartRate = 45;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R07'), 'R07 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });
});

// ---------------------------------------------------------------------------
// R08 — Temp ≥ 39.5°C or < 35°C → Level 2 exactly, never Level 1 (Req 3.9)
// ---------------------------------------------------------------------------

describe('R08 — Temperature extremes', () => {
  it('fires R08 at Level 2 when temperature is 40.0°C (high fever)', () => {
    const clean = baseline();
    clean.vitals.temperatureC = 40.0;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R08'), 'R08 should be in ruleIds');
    assert.equal(result.minLevel, 2, 'R08 alone must yield Level 2, not Level 1');
  });

  it('fires R08 at Level 2 when temperature is 34.0°C (hypothermia)', () => {
    const clean = baseline();
    clean.vitals.temperatureC = 34.0;
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('R08'), 'R08 should be in ruleIds');
    assert.equal(result.minLevel, 2, 'R08 alone must yield Level 2, not Level 1');
  });
});

// ---------------------------------------------------------------------------
// R09 — Red-flag symptom tags (Req 3.10)
//   Path A: tag alone → Level 2
//   Path B: tag + critical vital abnormal → Level 1
// ---------------------------------------------------------------------------

describe('R09 — Red-flag symptom tags', () => {
  it('fires R09 at Level 2 when chest_pain is present and vitals are normal', () => {
    const result = applyRules(baseline(), ['chest_pain'], baseContext());
    assert.ok(result.ruleIds.includes('R09'), 'R09 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  it('fires R09 at Level 1 when severe_bleeding is present and SpO2 is 85% (critical vital)', () => {
    const clean = baseline();
    clean.vitals.spO2 = 85; // also fires R01 — but R09 Level-1 escalation is the focus here
    const result = applyRules(clean, ['severe_bleeding'], baseContext());
    assert.ok(result.ruleIds.includes('R09'), 'R09 should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });
});

// ---------------------------------------------------------------------------
// R10 — Pregnancy + escalation tag → Level 2 (Req 3.11)
// ---------------------------------------------------------------------------

describe('R10 — Obstetric emergency', () => {
  it('fires R10 at Level 2 for a pregnant patient with vaginal_bleeding', () => {
    const ctx: RuleIntakeContext = { ...baseContext(), pregnant: true };
    const result = applyRules(baseline(), ['vaginal_bleeding'], ctx);
    assert.ok(result.ruleIds.includes('R10'), 'R10 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  it('fires R10 for a patient with pregnancy_related tag and severe_headache', () => {
    // pregnancy_related tag counts as the pregnancy base.
    // Use severe_headache (R10 escalation tag) instead of seizure to avoid R04 co-firing
    // at Level 1, which would pull minLevel down and make it impossible to verify R10's
    // own Level 2 contribution in isolation.
    const result = applyRules(baseline(), ['pregnancy_related', 'severe_headache'], baseContext());
    assert.ok(result.ruleIds.includes('R10'), 'R10 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });
});

// ---------------------------------------------------------------------------
// R11 — Age < 3 months AND fever or poor-feeding → Level 2 (Req 3.12)
// ---------------------------------------------------------------------------

describe('R11 — Young-infant emergency', () => {
  // 2-month-old infant: age 0 whole years → ageMonths 0 < 3.
  // Heart rate must sit inside the < 1-year safe zone [90, 160] so PAED_PULSE
  // does not co-fire and mask R11's own Level 2 contribution.
  function infantIntake(tags: string[]): { clean: CleanIntake; ctx: RuleIntakeContext } {
    const clean: CleanIntake = {
      age: 0,
      ageIsEstimated: false,
      sex: 'Female',
      vitals: {
        spO2: 98,
        bloodPressureSys: 80,
        bloodPressureDia: 50,
        heartRate: 120, // safe zone for < 1 yr (90–160)
        temperatureC: 37.0,
      },
      fahrenheitSuspect: null,
      missingVitals: [],
      warnings: [],
    };
    return { clean, ctx: { ...baseContext(), age: 0 } };
  }

  it('fires R11 at Level 2 for a 2-month-old with high_fever', () => {
    const { clean, ctx } = infantIntake(['high_fever']);
    const result = applyRules(clean, ['high_fever'], ctx);
    assert.ok(result.ruleIds.includes('R11'), 'R11 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  it('fires R11 at Level 2 for a 2-month-old with poor_feeding', () => {
    const { clean, ctx } = infantIntake(['poor_feeding']);
    const result = applyRules(clean, ['poor_feeding'], ctx);
    assert.ok(result.ruleIds.includes('R11'), 'R11 should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });
});

// ---------------------------------------------------------------------------
// R12 — suicidal_ideation → Level 2 + selfHarmFlag (Req 3.13)
// ---------------------------------------------------------------------------

describe('R12 — Suicidal ideation', () => {
  it('fires R12 at Level 2 and sets selfHarmFlag when suicidal_ideation tag is present', () => {
    const result = applyRules(baseline(), ['suicidal_ideation'], baseContext());
    assert.ok(result.ruleIds.includes('R12'), 'R12 should be in ruleIds');
    assert.equal(result.minLevel, 2);
    assert.equal(result.selfHarmFlag, true, 'selfHarmFlag must be true');
  });
});

// ---------------------------------------------------------------------------
// R13 — Diabetes + drowsiness or confusion → Level 2 exactly (Req 3.14)
// ---------------------------------------------------------------------------

describe('R13 — Diabetic emergency (never Level 1)', () => {
  it('fires R13 at Level 2 for a diabetic patient with drowsiness', () => {
    const ctx: RuleIntakeContext = { ...baseContext(), conditions: ['diabetes mellitus'] };
    const result = applyRules(baseline(), ['drowsiness'], ctx);
    assert.ok(result.ruleIds.includes('R13'), 'R13 should be in ruleIds');
    assert.equal(result.minLevel, 2, 'R13 must be pinned at Level 2, never Level 1');
  });

  it('fires R13 at Level 2 for a diabetic patient with confusion', () => {
    const ctx: RuleIntakeContext = { ...baseContext(), conditions: ['Type 2 Diabetic'] };
    const result = applyRules(baseline(), ['confusion'], ctx);
    assert.ok(result.ruleIds.includes('R13'), 'R13 should be in ruleIds');
    assert.equal(result.minLevel, 2, 'R13 must be pinned at Level 2, never Level 1');
  });
});

// ---------------------------------------------------------------------------
// PAED_PULSE — Paediatric pulse danger zones (Req 3.15)
// Three age bands tested: < 1 year, 1–5 years, 6–12 years
// ---------------------------------------------------------------------------

describe('PAED_PULSE — Paediatric pulse danger zones', () => {
  // Helper: build a CleanIntake for a child with known age in years
  function childIntake(ageYears: number, heartRate: number): CleanIntake {
    return {
      age: ageYears,
      ageIsEstimated: false,
      sex: 'Male',
      vitals: {
        // Keep all adult-rule vitals in normal range so only PAED_PULSE fires
        spO2: 98,
        bloodPressureSys: 110,
        bloodPressureDia: 70,
        heartRate,
        temperatureC: 37.0,
      },
      fahrenheitSuspect: null,
      missingVitals: [],
      warnings: [],
    };
  }

  // Band 1: age < 1 year (< 12 months) — l1High: 180, l1Low: 90
  it('fires PAED_PULSE at Level 1 for an 8-month-old with HR 190 bpm', () => {
    // 0.67 years → 8 months → band: maxAgeMonths 12, l1High 180
    const clean = childIntake(0, 190); // age 0 → 0 months < 12
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires PAED_PULSE at Level 2 for an 8-month-old with HR 170 bpm (L2 band)', () => {
    // 170 is > l2High (160) but ≤ l1High (180) for < 1 yr band → Level 2
    const clean = childIntake(0, 170);
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  // Band 2: 1–5 years (12–60 months) — l1High: 160, l1Low: 70
  it('fires PAED_PULSE at Level 1 for a 3-year-old with HR 165 bpm', () => {
    // 3 years → 36 months → band: maxAgeMonths 60, l1High 160
    const clean = childIntake(3, 165);
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires PAED_PULSE at Level 2 for a 3-year-old with HR 145 bpm (L2 band)', () => {
    // 145 > l2High (140) but ≤ l1High (160) → Level 2
    const clean = childIntake(3, 145);
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  // Band 3: 6–12 years (60–144 months) — l1High: 140, l1Low: 60
  it('fires PAED_PULSE at Level 1 for a 9-year-old with HR 145 bpm', () => {
    // 9 years → 108 months → band: maxAgeMonths 144, l1High 140
    const clean = childIntake(9, 145);
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });

  it('fires PAED_PULSE at Level 2 for a 9-year-old with HR 125 bpm (L2 band)', () => {
    // 125 > l2High (120) but ≤ l1High (140) → Level 2
    const clean = childIntake(9, 125);
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 2);
  });

  // Boundary check: HR exactly at l1High belongs to Level 1
  it('fires PAED_PULSE at Level 1 when HR is exactly the l1High boundary (3-year-old, HR 160)', () => {
    const clean = childIntake(3, 160);
    const result = applyRules(clean, [], baseContext());
    assert.ok(result.ruleIds.includes('PAED_PULSE'), 'PAED_PULSE should be in ruleIds');
    assert.equal(result.minLevel, 1);
  });
});

// ---------------------------------------------------------------------------
// Escalate-only constraint (Req 11.1, 11.4 / 10.1)
//
// When R01 fires (criticalRuleFired=true), decide() must return finalLevel=1
// and abstain=false regardless of what the model suggests (even Level 4).
// ---------------------------------------------------------------------------

describe('Escalate-only constraint — decide()', () => {
  it('returns finalLevel=1, abstain=false when R01 fires even if model suggests Level 4', () => {
    const clean = baseline();
    clean.vitals.spO2 = 85; // triggers R01 → criticalRuleFired=true

    const ruleResult = applyRules(clean, [], baseContext());
    assert.ok(ruleResult.criticalRuleFired, 'criticalRuleFired must be true for this test to be meaningful');

    // Simulate a model that (incorrectly) suggests a low-urgency Level 4
    const modelResult: ModelResult = {
      emergencyProbability: 0.05, // low probability — below borderline band
      suggestedLevel: 4,
      drivers: [],
    };

    const decision = decide({
      clean,
      ruleResult,
      modelResult,
      complaintText: 'Patient collapsed and unresponsive',
      tags: [],
    });

    assert.equal(decision.finalLevel, 1, 'finalLevel must be 1 when criticalRuleFired=true');
    assert.equal(decision.abstain, false, 'must not abstain when a Level 1 rule has fired');
    assert.equal(decision.abstainReason, null, 'abstainReason must be null');
  });
});
