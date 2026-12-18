import { describe, expect, it } from 'vitest';
import { triageRaw } from './intake';
import { section8OnlyFallback } from './useAdvancedTriage';

describe('Section 8-only offline fallback', () => {
  it('abstains when the canonical model is unavailable and no vital floor fires', () => {
    const result = section8OnlyFallback(triageRaw({ ageYears: 40, complaint: 'mild cough', vitals: {} }));
    expect(result).toMatchObject({ level: 'ABSTAIN', department: '', abstained: true, redFlags: [] });
  });

  it('uses only a primer Level 1 vital floor for a numeric fallback decision', () => {
    const result = section8OnlyFallback(triageRaw({ ageYears: 40, complaint: 'mild cough', vitals: { spO2: 82 } }));
    expect(result).toMatchObject({ level: 1, department: 'Emergency/Casualty', abstained: false, rulesFired: ['SPO2_CRITICAL_85'] });
    expect(result.redFlags).toEqual([]);
  });

  it('does not turn an amber Level 3 floor into a department prediction offline', () => {
    const result = section8OnlyFallback(triageRaw({ ageYears: 40, complaint: 'mild cough', vitals: { spO2: 93 } }));
    expect(result).toMatchObject({ level: 'ABSTAIN', department: '', abstained: true, rulesFired: ['SPO2_AMBER_9293'] });
  });
});
