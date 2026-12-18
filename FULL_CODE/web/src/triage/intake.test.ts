import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import generatedLexicon from './intake-lexicon.json';
import { buildFeatures, normalizeTriageText, triageRaw } from './intake';

describe('raw intake rules adapter', () => {
  it('normalizes repeated characters without removing ordinary doubles', () => {
    expect(normalizeTriageText('BREEEATHLESS, cooool')).toBe('breathless col');
  });

  it('keeps the exported special patterns equal to the Python lexicon source', () => {
    const pythonLexicon = JSON.parse(readFileSync(new URL('../../../h1_triage/utils/red_flag_lexicon.json', import.meta.url), 'utf8'));
    expect(generatedLexicon.special).toEqual(pythonLexicon);
  });

  it('uses the shared multilingual patterns and escalates a chest pain flag', () => {
    const result = triageRaw({ ageYears: 58, sex: 'Male', complaint: 'chest pain, sweating', vitals: { heartRate: 128, spO2: 91, bloodPressureSys: 94 } });
    expect(result.redFlags).toContain('RF_CHEST_PAIN_CARDIAC');
    expect(result.level).toBe(2);
  });

  it('uses Section 8 critical hypotension as a hard Level 1 floor', () => {
    const result = triageRaw({ ageYears: 42, complaint: 'mild sore throat', vitals: { bloodPressureSys: 40 } });
    expect(result.level).toBe(1);
    expect(result.rulesFired).toContain('SBP_SHOCK_80');
  });

  it('converts an entered Fahrenheit temperature and warns', () => {
    const result = buildFeatures({ ageYears: 42, complaint: 'bukhar', vitals: { temperatureC: 96 } });
    expect(result.vitals.tempC).toBe(35.6);
    expect(result.warnings.some(warning => warning.includes('Fahrenheit'))).toBe(true);
  });

  it('fires the pregnancy danger flag only with pregnancy context', () => {
    const pregnant = triageRaw({ ageYears: 28, sex: 'Female', pregnant: 'yes', complaint: 'severe headache and blurred vision', vitals: { bloodPressureSys: 164, bloodPressureDia: 112 } });
    const notPregnant = triageRaw({ ageYears: 28, sex: 'Female', pregnant: 'no', complaint: 'severe headache and blurred vision', vitals: { bloodPressureSys: 164, bloodPressureDia: 112 } });
    expect(pregnant.redFlags).toContain('RF_ECLAMPSIA_SIGNS');
    expect(pregnant.level).toBe(2);
    expect(notPregnant.redFlags).not.toContain('RF_ECLAMPSIA_SIGNS');
  });

  it('does not treat male patients as pregnant, even if the field is set accidentally', () => {
    const result = triageRaw({ ageYears: 30, sex: 'Male', pregnant: 'yes', complaint: 'headache and blurred vision', vitals: { bloodPressureSys: 165, bloodPressureDia: 110 } });
    expect(result.pregnant).toBe(false);
    expect(result.redFlags).not.toContain('RF_ECLAMPSIA_SIGNS');
  });

  it('abstains only for unassessable complaints with no more than one usable vital', () => {
    expect(triageRaw({ ageYears: 40, complaint: '', vitals: { heartRate: 80 } })).toMatchObject({ level: 'ABSTAIN', abstentionMessage: 'Cannot assess. Send to nurse now.' });
    expect(triageRaw({ ageYears: 40, complaint: 'fever', vitals: { heartRate: 80 } }).level).not.toBe('ABSTAIN');
    expect(triageRaw({ ageYears: 40, complaint: '', vitals: { heartRate: 80, spO2: 98 } }).level).not.toBe('ABSTAIN');
  });
});
