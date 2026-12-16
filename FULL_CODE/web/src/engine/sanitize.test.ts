/**
 * src/engine/sanitize.test.ts
 *
 * Unit tests for sanitizeIntake() — vital-sign validation & Fahrenheit detection.
 * Requirements: 11.2, 11.3, 11.4
 *
 * Run:
 *   node --import tsx --test src/engine/sanitize.test.ts
 */

import { describe, expect, it } from 'vitest';
import assert from 'node:assert/strict';
import { sanitizeIntake } from './sanitize.ts';
import { assess } from './index.ts';
import type { SanitizeInput } from './sanitize.ts';

// ---------------------------------------------------------------------------
// Helper: build a minimal valid SanitizeInput with vitals overrides
// ---------------------------------------------------------------------------
function makeInput(overrides: Partial<SanitizeInput> & { vitals?: SanitizeInput['vitals'] } = {}): SanitizeInput {
  return {
    age: 30,
    sex: 'Female',
    vitals: {
      heartRate: 80,
      bloodPressureSys: 120,
      bloodPressureDia: 80,
      spO2: 98,
      respiratoryRate: 16,
      temperatureC: 37.0,
      gcs: 15,
      ...overrides.vitals,
    },
    ...overrides,
  };
}

describe('sanitizeIntake — primer SBP usable range', () => {
  it('keeps SBP 40 usable and the hard-rule triage path returns Level 1', () => {
    const cleaned = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: 40 } }));
    expect(cleaned.vitals.bloodPressureSys).toBe(40);

    const result = assess({
      age: 30, sex: 'F', sbp: 40, complaint: 'normal complaint',
      conditions: [], medications: [],
    });
    expect(result.level).toBe(1);
  });

  it.each([19, 261])('treats SBP %i as missing with a warning', (sbp) => {
    const result = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: sbp } }));
    expect(result.vitals.bloodPressureSys).toBeUndefined();
    expect(result.missingVitals).toContain('Systolic BP');
    expect(result.warnings.some((warning) => warning.includes('Systolic BP'))).toBe(true);
  });

  it.each([20, 260])('accepts SBP %i at the usable-range boundary', (sbp) => {
    const result = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: sbp } }));
    expect(result.vitals.bloodPressureSys).toBe(sbp);
  });
});

// ---------------------------------------------------------------------------
// Test 1: Systolic BP = 0 → missing vital
// ---------------------------------------------------------------------------
describe('sanitizeIntake — systolic BP = 0', () => {
  it('marks bloodPressureSys as undefined and includes Systolic BP in missingVitals', () => {
    const result = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: 0 } }));

    assert.equal(result.vitals.bloodPressureSys, undefined,
      'bloodPressureSys should be undefined when entered as 0');

    assert.ok(
      result.missingVitals.some(v => v.includes('Systolic BP')),
      `missingVitals should include "Systolic BP", got: ${JSON.stringify(result.missingVitals)}`,
    );
  });

  it('attaches a warning about the zero value', () => {
    const result = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: 0 } }));

    assert.ok(
      result.warnings.some(w => w.includes('0')),
      `expected a warning mentioning "0", got: ${JSON.stringify(result.warnings)}`,
    );
  });
});

// ---------------------------------------------------------------------------
// Test 2: Temperature = 96 (Fahrenheit suspect range 90–110)
// ---------------------------------------------------------------------------
describe('sanitizeIntake — Fahrenheit suspect temperature (96)', () => {
  it('populates fahrenheitSuspect with the entered value', () => {
    const result = sanitizeIntake(makeInput({ vitals: { temperatureC: 96 } }));

    assert.notEqual(result.fahrenheitSuspect, null,
      'fahrenheitSuspect should be non-null for a value in the suspect range');

    assert.equal(result.fahrenheitSuspect!.enteredValue, 96);
  });

  it('converts 96 °F to approximately 35.6 °C (within ±0.1)', () => {
    const result = sanitizeIntake(makeInput({ vitals: { temperatureC: 96 } }));
    const converted = result.fahrenheitSuspect!.convertedCelsius;

    // 96 °F → (96 − 32) × 5/9 = 35.555… ≈ 35.6
    assert.ok(
      Math.abs(converted - 35.6) <= 0.1,
      `convertedCelsius should be ~35.6, got ${converted}`,
    );
  });

  it('marks temperature as missing and includes a Fahrenheit/confirm warning', () => {
    const result = sanitizeIntake(makeInput({ vitals: { temperatureC: 96 } }));

    assert.ok(
      result.missingVitals.some(v => v.toLowerCase().includes('temperature')),
      'Body Temperature should be in missingVitals',
    );

    const hasExpectedWarning = result.warnings.some(
      w => w.includes('Fahrenheit') || w.toLowerCase().includes('confirm'),
    );
    assert.ok(hasExpectedWarning,
      `warning should mention "Fahrenheit" or "confirm", got: ${JSON.stringify(result.warnings)}`);
  });
});

// ---------------------------------------------------------------------------
// Test 3: Impossible BP pair — diastolic > systolic (80/90)
// ---------------------------------------------------------------------------
describe('sanitizeIntake — inverted blood pressure pair (80 sys / 90 dia)', () => {
  it('marks both BP values as undefined', () => {
    const result = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: 80, bloodPressureDia: 90 } }));

    assert.equal(result.vitals.bloodPressureSys, undefined,
      'systolic should be undefined after inversion detection');
    assert.equal(result.vitals.bloodPressureDia, undefined,
      'diastolic should be undefined after inversion detection');
  });

  it('attaches a warning about the inversion', () => {
    const result = sanitizeIntake(makeInput({ vitals: { bloodPressureSys: 80, bloodPressureDia: 90 } }));

    const hasInversionWarning = result.warnings.some(
      w => w.toLowerCase().includes('diastolic') || w.toLowerCase().includes('invert') || w.toLowerCase().includes('entry error'),
    );
    assert.ok(hasInversionWarning,
      `expected a warning about the BP inversion, got: ${JSON.stringify(result.warnings)}`);
  });
});

// ---------------------------------------------------------------------------
// Test 4: SpO2 edge cases
// ---------------------------------------------------------------------------
describe('sanitizeIntake — SpO2 edge cases', () => {
  it('SpO2 = 0 → missing vital with a zero-value warning', () => {
    const result = sanitizeIntake(makeInput({ vitals: { spO2: 0 } }));

    assert.equal(result.vitals.spO2, undefined);
    assert.ok(
      result.missingVitals.some(v => v.toLowerCase().includes('spo2') || v.toLowerCase().includes('oximetr')),
      `missingVitals should include SpO2, got: ${JSON.stringify(result.missingVitals)}`,
    );
  });

  it('SpO2 = 30 → impossible range, treated as missing', () => {
    const result = sanitizeIntake(makeInput({ vitals: { spO2: 30 } }));

    assert.equal(result.vitals.spO2, undefined);
    assert.ok(
      result.missingVitals.some(v => v.toLowerCase().includes('spo2') || v.toLowerCase().includes('oximetr')),
      `missingVitals should include SpO2, got: ${JSON.stringify(result.missingVitals)}`,
    );
  });

  it('SpO2 = 101 → out-of-range, treated as missing', () => {
    const result = sanitizeIntake(makeInput({ vitals: { spO2: 101 } }));

    assert.equal(result.vitals.spO2, undefined);
    assert.ok(
      result.missingVitals.some(v => v.toLowerCase().includes('spo2') || v.toLowerCase().includes('oximetr')),
      `missingVitals should include SpO2, got: ${JSON.stringify(result.missingVitals)}`,
    );
  });
});

// ---------------------------------------------------------------------------
// Test 5: Age = 150 → invalid, ageIsEstimated
// ---------------------------------------------------------------------------
describe('sanitizeIntake — age out of range (150)', () => {
  it('sets age to undefined and ageIsEstimated to true', () => {
    const result = sanitizeIntake(makeInput({ age: 150 }));

    assert.equal(result.age, undefined,
      'age should be undefined for an out-of-range value');
    assert.equal(result.ageIsEstimated, true,
      'ageIsEstimated should be true when age is out of range');
  });
});
