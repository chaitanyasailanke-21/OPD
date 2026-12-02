/**
 * src/engine/abstain.test.ts
 *
 * Unit tests for decide() — abstention and final-level logic.
 * Requirements: 11.2, 11.3, 11.4
 *
 * Run:
 *   node --import tsx --test src/engine/abstain.test.ts
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from './abstain.ts';
import type { CleanIntake } from './sanitize.ts';
import type { RuleResult } from './rules.ts';
import type { ModelResult } from './score.ts';

// ---------------------------------------------------------------------------
// Minimal stubs
// ---------------------------------------------------------------------------

/** A clean intake where all three critical vitals are present. */
const baseClean: CleanIntake = {
  age: 35,
  ageIsEstimated: false,
  sex: 'Female',
  vitals: {
    spO2: 97,
    bloodPressureSys: 120,
    bloodPressureDia: 80,
    heartRate: 78,
    temperatureC: 37.0,
    respiratoryRate: 16,
    gcs: 15,
  },
  missingVitals: [],
  warnings: [],
  fahrenheitSuspect: null,
};

/** An intake where all three critical vitals are absent. */
const noCriticalVitalsClean: CleanIntake = {
  ...baseClean,
  vitals: {},
  missingVitals: ['Pulse Oximetry (SpO2)', 'Systolic BP', 'Heart Rate'],
};

/** RuleResult with no rules fired. */
const noRules: RuleResult = {
  ruleIds: [],
  minLevel: null,
  criticalRuleFired: false,
  selfHarmFlag: false,
  firedRules: [],
  redFlags: [],
};

/** RuleResult that marks a Level 1 (critical) rule as fired. */
const criticalRule: RuleResult = {
  ruleIds: ['R01'],
  minLevel: 1,
  criticalRuleFired: true,
  selfHarmFlag: false,
  firedRules: [{ id: 'R01', description: 'Cardiac arrest', level: 1, redFlagTags: [] }],
  redFlags: [],
};

/** RuleResult with a Level 2 rule fired (not critical). */
const level2Rule: RuleResult = {
  ruleIds: ['R03'],
  minLevel: 2,
  criticalRuleFired: false,
  selfHarmFlag: false,
  firedRules: [{ id: 'R03', description: 'Severe bleeding', level: 2, redFlagTags: [] }],
  redFlags: [],
};

/** Build a ModelResult with a given suggestedLevel and emergencyProbability. */
function makeModel(emergencyProbability: number, suggestedLevel: 1 | 2 | 3 | 4 | 5): ModelResult {
  return {
    emergencyProbability,
    suggestedLevel,
    drivers: [],
  };
}

// ---------------------------------------------------------------------------
// Test 1: Empty complaint → abstain
// ---------------------------------------------------------------------------
describe('decide — empty complaint', () => {
  it('abstains when complaint is an empty string', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: noRules,
      modelResult: makeModel(0.1, 5),
      complaintText: '',
      tags: [],
    });

    assert.equal(result.abstain, true,
      'should abstain when complaint is empty');
    assert.equal(result.abstainReason, 'empty_complaint');
  });

  it('abstains when complaint is whitespace only', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: noRules,
      modelResult: makeModel(0.1, 5),
      complaintText: '   ',
      tags: [],
    });

    assert.equal(result.abstain, true);
    assert.equal(result.abstainReason, 'empty_complaint');
  });
});

// ---------------------------------------------------------------------------
// Test 2: All three critical vitals missing, no tags → abstain
// ---------------------------------------------------------------------------
describe('decide — all critical vitals missing, no tags', () => {
  it('abstains when spO2, systolicBP, and pulse are all undefined and there are no tags', () => {
    const result = decide({
      clean: noCriticalVitalsClean,
      ruleResult: noRules,
      modelResult: makeModel(0.2, 4),
      complaintText: 'Patient looks unwell',
      tags: [],
    });

    assert.equal(result.abstain, true,
      'should abstain when all critical vitals are absent and no tags exist');
    assert.equal(result.abstainReason, 'missing_vitals_no_tags');
  });

  it('does NOT abstain on missing vitals when symptom tags are present', () => {
    const result = decide({
      clean: noCriticalVitalsClean,
      ruleResult: noRules,
      modelResult: makeModel(0.80, 1), // high prob to avoid borderline abstain
      complaintText: 'Chest pain',
      tags: ['chest_pain'],
    });

    // With tags present the missing_vitals_no_tags trigger should not fire
    assert.notEqual(result.abstainReason, 'missing_vitals_no_tags');
  });
});

// ---------------------------------------------------------------------------
// Test 3: Borderline probability 0.42 (in [0.25, 0.60]), no Level 1 rule
// ---------------------------------------------------------------------------
describe('decide — borderline model probability', () => {
  it('abstains when emergencyProbability is 0.42', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: noRules,
      modelResult: makeModel(0.42, 3),
      complaintText: 'Feeling dizzy',
      tags: ['dizziness'],
    });

    assert.equal(result.abstain, true,
      'should abstain for a borderline probability of 0.42');
    assert.equal(result.abstainReason, 'borderline_probability');
  });

  it('sets finalLevel to 2 when abstaining', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: noRules,
      modelResult: makeModel(0.42, 3),
      complaintText: 'Feeling dizzy',
      tags: ['dizziness'],
    });

    assert.equal(result.finalLevel, 2,
      'abstained patients should be treated as Level 2');
  });
});

// ---------------------------------------------------------------------------
// Test 4: Rule Level 2 + model Level 4 → rule-model disagreement → abstain
// ---------------------------------------------------------------------------
describe('decide — rule-model disagreement', () => {
  it('abstains when rule says Level 2 but model says Level 4', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: level2Rule,
      modelResult: makeModel(0.05, 4), // below borderline band
      complaintText: 'Severe bleeding reported',
      tags: ['severe_bleeding'],
    });

    assert.equal(result.abstain, true,
      'should abstain on rule-model disagreement (Level 2 vs Level 4)');
    assert.equal(result.abstainReason, 'rule_model_disagreement');
  });

  it('abstains when rule says Level 2 but model says Level 5', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: level2Rule,
      modelResult: makeModel(0.03, 5),
      complaintText: 'Severe bleeding reported',
      tags: ['severe_bleeding'],
    });

    assert.equal(result.abstain, true);
    assert.equal(result.abstainReason, 'rule_model_disagreement');
  });
});

// ---------------------------------------------------------------------------
// Test 5: Level 1 hard rule fired → never abstains, finalLevel = 1
// ---------------------------------------------------------------------------
describe('decide — Level 1 hard rule overrides all abstention logic', () => {
  it('does not abstain even with borderline probability when criticalRuleFired=true', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: criticalRule,
      modelResult: makeModel(0.42, 3), // normally would trigger borderline abstain
      complaintText: 'Cardiac arrest',
      tags: ['cardiac_arrest'],
    });

    assert.equal(result.abstain, false,
      'Level 1 hard rule should bypass all abstention logic');
    assert.equal(result.finalLevel, 1,
      'finalLevel must be 1 when criticalRuleFired is true');
  });

  it('does not abstain even with empty complaint when criticalRuleFired=true', () => {
    const result = decide({
      clean: baseClean,
      ruleResult: criticalRule,
      modelResult: makeModel(0.9, 1),
      complaintText: '', // normally would trigger empty_complaint abstain
      tags: [],
    });

    assert.equal(result.abstain, false);
    assert.equal(result.finalLevel, 1);
  });

  it('does not abstain even with all vitals missing when criticalRuleFired=true', () => {
    const result = decide({
      clean: noCriticalVitalsClean,
      ruleResult: criticalRule,
      modelResult: makeModel(0.9, 1),
      complaintText: 'Unresponsive',
      tags: [],
    });

    assert.equal(result.abstain, false);
    assert.equal(result.finalLevel, 1);
  });
});
