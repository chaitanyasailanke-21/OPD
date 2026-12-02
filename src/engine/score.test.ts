/**
 * src/engine/score.test.ts
 *
 * Unit tests for scoreModel() — logistic-regression risk scoring.
 * Requirements: 11.2, 11.3, 11.4
 *
 * Run:
 *   node --import tsx --test src/engine/score.test.ts
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scoreModel } from './score.ts';
import type { CleanIntake } from './sanitize.ts';

// ---------------------------------------------------------------------------
// Minimal CleanIntake stubs
// ---------------------------------------------------------------------------

/** Healthy adult with normal vitals — baseline low-risk input. */
const baselineClean: CleanIntake = {
  age: 40,
  ageIsEstimated: false,
  sex: 'Female',
  vitals: {
    spO2: 97,
    heartRate: 75,
    bloodPressureSys: 120,
    bloodPressureDia: 80,
    temperatureC: 37.0,
    respiratoryRate: 16,
    gcs: 15,
  },
  missingVitals: [],
  warnings: [],
  fahrenheitSuspect: null,
};

/** High-risk input: low SpO2, low BP, tachycardic pulse — Req 11.4 */
const highRiskClean: CleanIntake = {
  age: 65,
  ageIsEstimated: false,
  sex: 'Male',
  vitals: {
    spO2: 85,          // critically low
    heartRate: 160,    // tachycardia
    bloodPressureSys: 75, // hypotension
    bloodPressureDia: 50,
    temperatureC: 38.9,
    respiratoryRate: 28,
    gcs: 12,
  },
  missingVitals: [],
  warnings: [],
  fahrenheitSuspect: null,
};

// ---------------------------------------------------------------------------
// Test 1: emergencyProbability is in [0, 1]
// ---------------------------------------------------------------------------
describe('scoreModel — emergencyProbability range', () => {
  it('returns a probability in [0, 1] for a baseline input with no tags', () => {
    const result = scoreModel(baselineClean, []);

    assert.ok(
      result.emergencyProbability >= 0 && result.emergencyProbability <= 1,
      `emergencyProbability ${result.emergencyProbability} should be in [0, 1]`,
    );
  });

  it('returns a probability in [0, 1] for a high-risk input with tags', () => {
    const result = scoreModel(highRiskClean, ['chest_pain', 'shortness_of_breath'], ['cardiac'], ['warfarin']);

    assert.ok(
      result.emergencyProbability >= 0 && result.emergencyProbability <= 1,
      `emergencyProbability ${result.emergencyProbability} should be in [0, 1]`,
    );
  });
});

// ---------------------------------------------------------------------------
// Test 2: suggestedLevel is one of {1, 2, 3, 4, 5}
// ---------------------------------------------------------------------------
describe('scoreModel — suggestedLevel validity', () => {
  const validLevels = new Set([1, 2, 3, 4, 5]);

  it('returns a valid level for baseline low-risk input', () => {
    const result = scoreModel(baselineClean, []);

    assert.ok(
      validLevels.has(result.suggestedLevel),
      `suggestedLevel ${result.suggestedLevel} should be one of {1,2,3,4,5}`,
    );
  });

  it('returns a valid level for high-risk input', () => {
    const result = scoreModel(highRiskClean, ['cardiac_arrest']);

    assert.ok(
      validLevels.has(result.suggestedLevel),
      `suggestedLevel ${result.suggestedLevel} should be one of {1,2,3,4,5}`,
    );
  });

  it('returns a valid level when all vitals are missing', () => {
    const noVitalsClean: CleanIntake = {
      ...baselineClean,
      vitals: {},
      missingVitals: ['Systolic BP', 'Heart Rate', 'Pulse Oximetry (SpO2)'],
    };
    const result = scoreModel(noVitalsClean, []);

    assert.ok(
      validLevels.has(result.suggestedLevel),
      `suggestedLevel ${result.suggestedLevel} should be one of {1,2,3,4,5}`,
    );
  });
});

// ---------------------------------------------------------------------------
// Test 3: drivers has at most 3 entries
// ---------------------------------------------------------------------------
describe('scoreModel — drivers array length', () => {
  it('returns at most 3 drivers for a baseline input', () => {
    const result = scoreModel(baselineClean, []);

    assert.ok(
      result.drivers.length <= 3,
      `expected at most 3 drivers, got ${result.drivers.length}`,
    );
  });

  it('returns at most 3 drivers for a high-risk input with many features', () => {
    const result = scoreModel(
      highRiskClean,
      ['chest_pain', 'shortness_of_breath', 'seizure'],
      ['diabetes', 'cardiac', 'copd'],
      ['warfarin', 'heparin', 'steroids'],
    );

    assert.ok(
      result.drivers.length <= 3,
      `expected at most 3 drivers, got ${result.drivers.length}`,
    );
  });

  it('each driver has the required shape', () => {
    const result = scoreModel(highRiskClean, ['chest_pain']);

    for (const driver of result.drivers) {
      assert.ok(typeof driver.featureKey === 'string', 'featureKey should be a string');
      assert.ok(typeof driver.label === 'string', 'label should be a string');
      assert.ok(typeof driver.contribution === 'number', 'contribution should be a number');
      assert.ok(driver.direction === 'up' || driver.direction === 'down',
        `direction should be "up" or "down", got "${driver.direction}"`);
    }
  });
});

// ---------------------------------------------------------------------------
// Test 4: High-risk vitals (spO2=85, systolicBP=75, pulse=160) → p > 0.5
// ---------------------------------------------------------------------------
describe('scoreModel — high-risk vitals produce elevated probability', () => {
  it('emergencyProbability > 0.5 for spO2=85, systolicBP=75, pulse=160', () => {
    const result = scoreModel(highRiskClean, []);

    assert.ok(
      result.emergencyProbability > 0.5,
      `expected emergencyProbability > 0.5 for high-risk vitals, got ${result.emergencyProbability}`,
    );
  });

  it('high-risk score exceeds baseline score', () => {
    const baseline = scoreModel(baselineClean, []);
    const highRisk = scoreModel(highRiskClean, []);

    assert.ok(
      highRisk.emergencyProbability > baseline.emergencyProbability,
      `high-risk probability (${highRisk.emergencyProbability}) should exceed ` +
      `baseline (${baseline.emergencyProbability})`,
    );
  });
});
