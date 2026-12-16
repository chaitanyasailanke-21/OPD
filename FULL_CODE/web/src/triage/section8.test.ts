import { describe, expect, it } from 'vitest';
import { cleanVitals, enforceSection8Floor, evaluateSection8, shouldAbstain } from './section8';

const evalRule = (rule: string, vitals: Parameters<typeof cleanVitals>[0], age = 30, pregnant = false, distress = false) =>
  expect(evaluateSection8(cleanVitals(vitals), age, pregnant, distress).ruleIds).toContain(rule);

describe('Section 8 vital escalation mirror', () => {
  it('keeps SBP 40 as usable and escalates a normal complaint to Level 1', () => {
    const vitals = cleanVitals({ sbp: 40 });
    expect(vitals.sbp).toBe(40);
    expect(evaluateSection8(vitals, 30).levelFloor).toBe(1);
  });

  it.each([
    ['SPO2_CRITICAL_85', { spo2: 84 }, 30, false, false],
    ['SPO2_CRITICAL_90_RESP', { spo2: 89 }, 30, false, true],
    ['SBP_SHOCK_80', { sbp: 79 }, 10, false, false],
    ['SBP_PALS_NEONATE', { sbp: 59 }, 0, false, false],
    ['SBP_PALS_INFANT', { sbp: 69 }, 0.5, false, false],
    ['SBP_PALS_CHILD', { sbp: 70 }, 5, false, false],
    ['HR_BRADY_CHILD', { hr: 59 }, 7, false, false],
  ] as const)('%s triggers a Level 1 floor', (rule, vitals, age, pregnant, distress) => {
    evalRule(rule, vitals, age, pregnant, distress);
    expect(evaluateSection8(cleanVitals(vitals), age, pregnant, distress).levelFloor).toBe(1);
  });

  it.each([
    ['SPO2_DANGER_92', { spo2: 91 }, 30, false],
    ['TEMP_HYPO_35', { tempC: 35 }, 30, false],
    ['TEMP_INFANT_FEVER', { tempC: 38 }, 0.1, false],
    ['TEMP_INFANT_COLD', { tempC: 35.5 }, 0.1, false],
    ['HR_DANGER_INFANT', { hr: 181 }, 0.1, false],
    ['HR_DANGER_TODDLER', { hr: 161 }, 2, false],
    ['HR_DANGER_CHILD', { hr: 141 }, 7, false],
    ['HR_DANGER_SCHOOLAGE', { hr: 121 }, 12, false],
    ['HR_DANGER_ADULT', { hr: 131 }, 16, false],
    ['SBP_DANGER_LOW', { sbp: 90 }, 10, false],
    ['SBP_DANGER_HIGH', { sbp: 220 }, 16, false],
    ['SBP_PREG_160', { sbp: 160 }, 25, true],
    ['DBP_PREG_110', { dbp: 110 }, 25, true],
  ] as const)('%s triggers a Level 2 floor', (rule, vitals, age, pregnant) => {
    evalRule(rule, vitals, age, pregnant);
    expect(evaluateSection8(cleanVitals(vitals), age, pregnant).levelFloor).toBe(2);
  });

  it.each([
    ['SPO2_AMBER_9293', { spo2: 93 }, 30, false],
    ['TEMP_AMBER_391', { tempC: 39.1 }, 1, false],
    ['HR_AMBER_ADULT', { hr: 111 }, 30, false],
    ['SBP_PREG_AMBER', { sbp: 140 }, 25, true],
    ['DBP_PREG_AMBER', { dbp: 90 }, 25, true],
  ] as const)('%s triggers a Level 3 floor', (rule, vitals, age, pregnant) => {
    evalRule(rule, vitals, age, pregnant);
    expect(evaluateSection8(cleanVitals(vitals), age, pregnant).levelFloor).toBe(3);
  });

  it('handles zero blood pressure and a Fahrenheit temperature of 96', () => {
    const cleaned = cleanVitals({ sbp: 0, dbp: 0, tempC: 96 });
    expect(cleaned.sbp).toBeUndefined();
    expect(cleaned.dbp).toBeUndefined();
    expect(cleaned.tempC).toBe(35.6);
    expect(cleaned.warnings).toHaveLength(2);
  });

  it('keeps the rule floor when the model proposes a lower urgency', () => {
    expect(enforceSection8Floor(1, 5)).toBe(1);
    expect(enforceSection8Floor(2, 4)).toBe(2);
    expect(enforceSection8Floor(null, 4)).toBe(4);
  });

  it('abstains for an uninformative complaint with at most one usable vital', () => {
    expect(shouldAbstain('?', 1, true)).toBe(true);
    expect(shouldAbstain('chest pain', 1, false)).toBe(false);
    expect(shouldAbstain('?', 2, true)).toBe(false);
  });
});
