import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import generatedLexicon from './intake-lexicon.json';
import { buildFeatures, normalizeTriageText, triageRaw, type RawTriageIntake } from './intake';
import type { RulesOnlyLevel } from './section8';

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

  it('recognizes pregnancy context stated in the complaint for eclampsia signs', () => {
    const result = triageRaw({ ageYears: 28, sex: 'Female', pregnant: 'no', complaint: 'pregnant with severe headache and blurry vision', vitals: {} });
    expect(result.redFlags).toContain('RF_ECLAMPSIA_SIGNS');
    expect(result.level).toBe(2);
  });

  it('detects pregnancy bleeding aliases only with pregnancy context', () => {
    const pregnant = triageRaw({ ageYears: 28, sex: 'Female', pregnant: 'yes', complaint: 'vaginal bleeding', vitals: {} });
    const nonPregnant = triageRaw({ ageYears: 28, sex: 'Female', pregnant: 'no', complaint: 'vaginal bleeding', vitals: {} });
    const male = triageRaw({ ageYears: 28, sex: 'Male', pregnant: 'yes', complaint: 'pregnant with vaginal bleeding', vitals: {} });
    expect(pregnant.redFlags).toContain('RF_PREGNANCY_BLEEDING');
    expect(nonPregnant.redFlags).not.toContain('RF_PREGNANCY_BLEEDING');
    expect(male.redFlags).not.toContain('RF_PREGNANCY_BLEEDING');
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

describe('primer-based synthetic intake checks', () => {
  const cases: { name: string; intake: RawTriageIntake; level: RulesOnlyLevel; flag?: string; flags?: string[]; tempC?: number }[] = [
    { name: 'cardiac-equivalent gas complaint', intake: { ageYears: 70, sex: 'Male', knownConditions: ['diabetes'], complaint: 'gas, sweating and uneasy', vitals: {} }, level: 2, flag: 'RF_CHEST_PAIN_CARDIAC' },
    { name: 'severe breathing difficulty', intake: { ageYears: 45, complaint: 'cannot breathe, struggling to breathe', vitals: {} }, level: 2, flag: 'RF_RESP_DISTRESS' },
    { name: 'stroke-like symptoms', intake: { ageYears: 68, complaint: 'sudden face droop and one-sided weakness, slurred speech', vitals: {} }, level: 2, flag: 'RF_STROKE_SIGNS' },
    { name: 'unresponsive', intake: { ageYears: 70, complaint: 'unresponsive', vitals: {} }, level: 1, flag: 'RF_ALTERED_SENSORIUM' },
    { name: 'snakebite', intake: { ageYears: 31, complaint: 'snake bite, no symptoms', vitals: {} }, level: 2, flag: 'RF_SNAKEBITE' },
    { name: 'uncontrolled major bleeding', intake: { ageYears: 35, complaint: 'wound bleeding will not stop', vitals: {} }, level: 1, flag: 'RF_SEVERE_BLEEDING' },
    { name: 'mild fever', intake: { ageYears: 24, complaint: 'mild fever', vitals: { temperatureC: 37.5 } }, level: 4 },
    { name: 'fever in an infant under three months', intake: { ageYears: 0, ageMonths: 2, complaint: 'fever', vitals: { temperatureC: 38.2 } }, level: 2, flag: 'RF_HIGH_FEVER_INFANT' },
    { name: 'pregnancy danger signs and severe BP', intake: { ageYears: 30, sex: 'Female', pregnant: 'yes', complaint: 'severe headache and blurred vision', vitals: { bloodPressureSys: 165, bloodPressureDia: 112 } }, level: 2, flag: 'RF_ECLAMPSIA_SIGNS' },
    { name: 'missing vitals with a usable complaint', intake: { ageYears: 42, complaint: 'mild back pain', vitals: {} }, level: 4 },
    { name: 'invalid BP is discarded', intake: { ageYears: 40, complaint: 'toothache', vitals: { bloodPressureSys: 999, bloodPressureDia: 0 } }, level: 5 },
    { name: 'Fahrenheit temperature is converted', intake: { ageYears: 42, complaint: 'fever', vitals: { temperatureC: 101.3 } }, level: 4, tempC: 38.5 },
    { name: 'blank complaint with no vitals abstains', intake: { ageYears: 42, complaint: '', vitals: {} }, level: 'ABSTAIN' },
    { name: 'Hinglish breathing complaint', intake: { ageYears: 23, complaint: 'saans nahi aa rahi', vitals: {} }, level: 2, flag: 'RF_RESP_DISTRESS' },
    { name: 'multiple red flags are preserved', intake: { ageYears: 58, sex: 'Male', complaint: 'chest pain, sweating and breathing difficulty', vitals: {} }, level: 2, flags: ['RF_CHEST_PAIN_CARDIAC', 'RF_RESP_DISTRESS'] },
    { name: 'pesticide ingestion', intake: { ageYears: 24, complaint: 'swallowed pesticide and vomiting', vitals: {} }, level: 2, flag: 'RF_POISONING' },
    { name: 'convulsing now', intake: { ageYears: 12, complaint: 'convulsing now', vitals: {} }, level: 1, flag: 'RF_SEIZURE' },
    { name: 'infant temperature below 36 C', intake: { ageYears: 0, ageMonths: 2, complaint: 'not feeding', vitals: { temperatureC: 35 } }, level: 2 },
    { name: 'bleeding during pregnancy', intake: { ageYears: 27, sex: 'Female', pregnant: 'yes', complaint: 'bleeding in pregnancy', vitals: {} }, level: 2, flag: 'RF_PREGNANCY_BLEEDING' },
    { name: 'mild toothache', intake: { ageYears: 40, complaint: 'toothache', vitals: {} }, level: 5 },
  ];

  it.each(cases)('$name', ({ intake, level, flag, flags, tempC }) => {
    const result = triageRaw(intake);
    expect(result.level).toBe(level);
    if (flag) expect(result.redFlags).toContain(flag);
    if (flags) expect(result.redFlags).toEqual(flags);
    if (tempC) expect(result.vitals.tempC).toBe(tempC);
    if (level === 1) expect(result.department).toBe('Emergency/Casualty');
  });

  it('does not treat a denied or historical Level 1 phrase as a current Step A sign', () => {
    const denied = triageRaw({ ageYears: 40, complaint: 'not unconscious, alert and speaking', vitals: {} });
    const historical = buildFeatures({ ageYears: 40, complaint: 'routine visit', knownConditions: ['unconscious in 2022'], vitals: {} });
    expect(denied.features.l1_unresponsive).toBe(false);
    expect(denied.level).not.toBe(1);
    expect(historical.features.l1_unresponsive).toBe(false);
    const negatedFlags = triageRaw({ ageYears: 40, complaint: 'not bleeding, not unconscious, no seizure', knownConditions: ['history of seizure in 2022'], vitals: {} });
    expect(negatedFlags.redFlags).not.toContain('RF_ALTERED_SENSORIUM');
    expect(negatedFlags.redFlags).not.toContain('RF_SEVERE_BLEEDING');
    expect(negatedFlags.redFlags).not.toContain('RF_SEIZURE');
    expect(negatedFlags.level).not.toBe(1);
  });

  it('keeps recent resolved fits at Level 2 rather than calling them active Level 1 convulsions', () => {
    const result = triageRaw({ ageYears: 12, complaint: 'fit ended an hour ago, now sleepy', vitals: {} });
    expect(result.level).toBe(2);
    expect(result.redFlags).toContain('RF_SEIZURE');
    expect(result.features.l1_active_convulsions).toBe(false);
  });

  it.each(['having a seizure now', 'seizure happening now', 'fits happening now'])('treats current seizure phrase as active: %s', complaint => {
    const result = triageRaw({ ageYears: 30, complaint, vitals: {} });
    expect(result.redFlags).toContain('RF_SEIZURE');
    expect(result.features.l1_active_convulsions).toBe(true);
    expect(result.level).toBe(1);
  });

  it.each([
    ['Hinglish breathing difficulty', { ageYears: 30, complaint: 'saans phool rahi hai', vitals: {} }, 'RF_RESP_DISTRESS'],
    ['shortness of breath', { ageYears: 30, complaint: 'shortness of breath', vitals: {} }, 'RF_RESP_DISTRESS'],
    ['Devanagari breathing difficulty', { ageYears: 30, complaint: 'सांस लेने में दिक्कत', vitals: {} }, 'RF_RESP_DISTRESS'],
    ['pregnancy danger symptoms', { ageYears: 30, sex: 'Female', pregnant: 'yes', complaint: 'severe headache and blurred vision', vitals: {} }, 'RF_ECLAMPSIA_SIGNS'],
    ['dengue warning signs', { ageYears: 30, complaint: 'fever for 3 days, nose bleeding', vitals: {} }, 'RF_DENGUE_WARNING'],
    ['SMS chest-pain shorthand', { ageYears: 30, complaint: 'c/o chest pn x2h with sweating', vitals: {} }, 'RF_CHEST_PAIN_CARDIAC'],
  ] as const)('detects %s', (_name, intake, expectedFlag) => {
    const result = triageRaw(intake);
    expect(result.redFlags).toContain(expectedFlag);
    expect(result.level).toBeLessThanOrEqual(2);
  });

  it('always abstains on a Section 7 informationless complaint with at most one usable vital', () => {
    const result = triageRaw({ ageYears: 40, complaint: 'doctor ko dikhana hai', vitals: { heartRate: 80 } });
    expect(result.level).toBe('ABSTAIN');
    expect(result.department).toBe('');
  });

  it('does not abstain under Section 7 when two usable vitals are available', () => {
    const result = triageRaw({ ageYears: 40, complaint: 'same', vitals: { heartRate: 80, temperatureC: 37 } });
    expect(result.level).not.toBe('ABSTAIN');
  });
});
