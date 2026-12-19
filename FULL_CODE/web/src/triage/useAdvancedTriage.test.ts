import { describe, expect, it } from 'vitest';
import { triageRaw } from './intake';
import { section8OnlyFallback } from './useAdvancedTriage';

describe('no-model safety fallback', () => {
  it.each([
    ['active seizure', { ageYears: 40, complaint: 'convulsing now', vitals: {} }, 1, 'RF_SEIZURE'],
    ['eclampsia warning symptoms', { ageYears: 28, sex: 'Female', pregnant: 'yes', complaint: 'severe headache and blurred vision', vitals: {} }, 2, 'RF_ECLAMPSIA_SIGNS'],
    ['pregnancy bleeding', { ageYears: 28, sex: 'Female', pregnant: 'yes', complaint: 'heavy vaginal bleeding during pregnancy', vitals: {} }, 2, 'RF_PREGNANCY_BLEEDING'],
    ['severe breathing difficulty', { ageYears: 45, complaint: 'cannot breathe, struggling to breathe', vitals: {} }, 2, 'RF_RESP_DISTRESS'],
  ] as const)('retains the rules-only escalation for %s', (_name, intake, level, flag) => {
    const result = section8OnlyFallback(triageRaw(intake));
    expect(result.level).toBe(level);
    expect(result.redFlags).toContain(flag);
    expect(result.modelDecision).toBeUndefined();
    expect(result.abstained).toBe(false);
  });

  it('does not escalate a negated chest-pain complaint', () => {
    const result = section8OnlyFallback(triageRaw({ ageYears: 40, complaint: 'no chest pain', vitals: {} }));
    expect(result.level).toBe('ABSTAIN');
    expect(result.redFlags).not.toContain('RF_CHEST_PAIN_CARDIAC');
  });
});
