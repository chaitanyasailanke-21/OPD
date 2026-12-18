/**
 * TypeScript mirror of the H1 vital escalation rules in FULL_CODE/h1_triage/utils/vitals.py.
 * Rules are hard floors: a model may make the result more urgent, never less urgent.
 */
export interface VitalsInput {
  sbp?: number | null;
  dbp?: number | null;
  hr?: number | null;
  tempC?: number | null;
  spo2?: number | null;
}

export interface CleanVitals {
  sbp?: number;
  dbp?: number;
  hr?: number;
  tempC?: number;
  spo2?: number;
  nUsable: number;
  warnings: string[];
}

export interface Section8Result {
  levelFloor: 1 | 2 | 3 | null;
  ruleIds: string[];
}

const finite = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

export function cleanVitals(input: VitalsInput): CleanVitals {
  const warnings: string[] = [];
  let sbp = finite(input.sbp);
  let dbp = finite(input.dbp);
  const hr = finite(input.hr);
  let tempC = finite(input.tempC);
  const spo2 = finite(input.spo2);

  if (sbp === 0 && dbp === 0) {
    warnings.push('Blood pressure entered as 0/0; treated as missing.');
    sbp = undefined;
    dbp = undefined;
  } else if (sbp !== undefined && dbp !== undefined && sbp < dbp) {
    [sbp, dbp] = [dbp, sbp];
    warnings.push('Systolic and diastolic pressure were reversed and have been swapped.');
  }
  // Keep this rules-only mirror aligned with Primer Section 7's usable BP range.
  if (sbp !== undefined && (sbp < 20 || sbp > 260)) sbp = undefined;
  if (dbp !== undefined && (dbp < 20 || dbp > 160)) dbp = undefined;
  if (hr !== undefined && (hr < 25 || hr > 250 || hr === 0)) warnings.push('Pulse treated as missing.');
  const cleanHr = hr !== undefined && hr >= 25 && hr <= 250 && hr !== 0 ? hr : undefined;
  if (tempC !== undefined && tempC >= 86 && tempC <= 113) {
    tempC = Number((((tempC - 32) * 5) / 9).toFixed(1));
    warnings.push('Temperature checked as Fahrenheit and converted to Celsius.');
  }
  if (tempC !== undefined && (tempC < 30 || tempC > 45 || tempC === 0)) tempC = undefined;
  const cleanSpo2 = spo2 !== undefined && spo2 >= 50 && spo2 <= 100 ? spo2 : undefined;
  return {
    sbp, dbp, hr: cleanHr, tempC, spo2: cleanSpo2,
    nUsable: [sbp, cleanHr, tempC, cleanSpo2].filter(value => value !== undefined).length,
    warnings,
  };
}

export function evaluateSection8(
  v: CleanVitals,
  ageYears: number,
  pregnant = false,
  respiratoryDistress = false,
): Section8Result {
  const rules: string[] = [];
  const age = Number.isFinite(ageYears) ? Math.max(0, ageYears) : 0;
  if (v.spo2 !== undefined && v.spo2 < 85) rules.push('SPO2_CRITICAL_85');
  else if (v.spo2 !== undefined && v.spo2 < 90 && respiratoryDistress) rules.push('SPO2_CRITICAL_90_RESP');
  if (v.sbp !== undefined) {
    if (age >= 10 && v.sbp < 80) rules.push('SBP_SHOCK_80');
    if (age < 10) {
      if (age < 1 / 12 && v.sbp < 60) rules.push('SBP_PALS_NEONATE');
      else if (age < 1 && v.sbp < 70) rules.push('SBP_PALS_INFANT');
      else if (v.sbp < 70 + 2 * age) rules.push('SBP_PALS_CHILD');
    }
  }
  if (v.hr !== undefined && age < 8 && v.hr < 60) rules.push('HR_BRADY_CHILD');
  if (rules.length) return { levelFloor: 1, ruleIds: rules };

  if (v.spo2 !== undefined && v.spo2 < 92) rules.push('SPO2_DANGER_92');
  if (v.tempC !== undefined) {
    if (v.tempC <= 35) rules.push('TEMP_HYPO_35');
    if (age < 0.25 && v.tempC >= 38) rules.push('TEMP_INFANT_FEVER');
    if (age < 0.25 && v.tempC < 36) rules.push('TEMP_INFANT_COLD');
  }
  if (v.hr !== undefined) {
    if (age < 0.25 && v.hr > 180) rules.push('HR_DANGER_INFANT');
    else if (age < 3 && v.hr > 160) rules.push('HR_DANGER_TODDLER');
    else if (age < 8 && v.hr > 140) rules.push('HR_DANGER_CHILD');
    else if (age < 16 && (v.hr > 120 || v.hr <= 40)) rules.push('HR_DANGER_SCHOOLAGE');
    else if (age >= 16 && (v.hr >= 131 || v.hr <= 40)) rules.push('HR_DANGER_ADULT');
  }
  if (v.sbp !== undefined) {
    if (age >= 10 && v.sbp <= 90) rules.push('SBP_DANGER_LOW');
    if (age >= 16 && v.sbp >= 220) rules.push('SBP_DANGER_HIGH');
  }
  if (pregnant) {
    if (v.sbp !== undefined && v.sbp >= 160) rules.push('SBP_PREG_160');
    if (v.dbp !== undefined && v.dbp >= 110) rules.push('DBP_PREG_110');
  }
  if (rules.length) return { levelFloor: 2, ruleIds: rules };

  if (v.spo2 !== undefined && v.spo2 >= 92 && v.spo2 <= 93) rules.push('SPO2_AMBER_9293');
  if (v.tempC !== undefined && age >= 0.25 && v.tempC >= 39.1) rules.push('TEMP_AMBER_391');
  if (v.hr !== undefined && age >= 16 && v.hr >= 111 && v.hr <= 130) rules.push('HR_AMBER_ADULT');
  if (pregnant) {
    if (v.sbp !== undefined && v.sbp >= 140 && v.sbp <= 159) rules.push('SBP_PREG_AMBER');
    if (v.dbp !== undefined && v.dbp >= 90 && v.dbp <= 109) rules.push('DBP_PREG_AMBER');
  }
  return { levelFloor: rules.length ? 3 : null, ruleIds: rules };
}

export function enforceSection8Floor(floor: 1 | 2 | 3 | null, modelLevel: 1 | 2 | 3 | 4 | 5): 1 | 2 | 3 | 4 | 5 {
  return floor === null ? modelLevel : Math.min(floor, modelLevel) as 1 | 2 | 3 | 4 | 5;
}

export function shouldAbstain(complaint: string, usableVitals: number, uninformative = false): boolean {
  return (uninformative || complaint.trim().length < 3) && usableVitals <= 1;
}

export type RulesOnlyLevel = 1 | 2 | 3 | 4 | 5 | 'ABSTAIN';
export interface RulesOnlyDecision {
  triageLevel: RulesOnlyLevel;
  department: string;
  redFlags: string[];
  vitalRules: string[];
}

/** Apply the primer rules pipeline to already-extracted deterministic features. */
export function evaluateRulesOnly(input: {
  vitals: CleanVitals;
  ageYears: number;
  pregnant?: boolean;
  respiratoryDistress?: boolean;
  redFlags: string[];
  features: Record<string, number | boolean>;
}): RulesOnlyDecision {
  const { vitals, redFlags } = input;
  const age = Number.isFinite(input.ageYears) ? Math.max(0, input.ageYears) : 0;
  const f = input.features;
  const has = (key: string) => Boolean(f[key]);
  const abstainSignal = has('is_unassessable_complaint') || has('is_empty') || Number(f.complaint_len ?? 0) < 3;
  if (abstainSignal && vitals.nUsable <= 1) {
    return { triageLevel: 'ABSTAIN', department: '', redFlags: [...redFlags], vitalRules: [] };
  }

  const vital = evaluateSection8(vitals, age, input.pregnant, input.respiratoryDistress);
  const emergency = 'Emergency/Casualty';
  if (vital.levelFloor === 1) return { triageLevel: 1, department: emergency, redFlags: [...redFlags], vitalRules: vital.ruleIds };
  const textL1 = Boolean(f.l1_unresponsive)
    || Boolean(f.l1_active_convulsions)
    || Boolean(f.l1_uncontrolled_major_bleeding)
    || (redFlags.includes('RF_POISONING') && redFlags.includes('RF_ALTERED_SENSORIUM'))
    || redFlags.includes('RF_ANAPHYLAXIS')
    || (redFlags.includes('RF_HYPOGLYCAEMIA') && redFlags.includes('RF_ALTERED_SENSORIUM'))
    || (redFlags.includes('RF_DKA_SIGNS') && redFlags.includes('RF_ALTERED_SENSORIUM'));
  if (textL1) return { triageLevel: 1, department: emergency, redFlags: [...redFlags], vitalRules: vital.ruleIds };
  if (vital.levelFloor === 2 || redFlags.length > 0) {
    return { triageLevel: 2, department: emergency, redFlags: [...redFlags], vitalRules: vital.ruleIds };
  }
  if (vital.levelFloor === 3) {
    return { triageLevel: 3, department: routeRulesDepartment(f, age), redFlags: [...redFlags], vitalRules: vital.ruleIds };
  }

  const twoResources = (has('dept_surgery') && has('ctx_severity_amplifier'))
    || has('dept_pulmo_tb')
    || (has('ctx_diarrhoea') && has('ctx_vomiting') && age >= 12)
    || (has('dept_ortho') && has('ctx_severity_amplifier'))
    || (has('rf_dengue_warning') && redFlags.length === 0);
  if (twoResources) return { triageLevel: 3, department: routeRulesDepartment(f, age), redFlags: [...redFlags], vitalRules: [] };
  if (age < 0.25) return { triageLevel: 4, department: routeRulesDepartment(f, age), redFlags: [...redFlags], vitalRules: [] };
  if ((has('dept_derma') || has('dept_dental') || has('dept_ophtho')) && !has('ctx_severity_amplifier') && !has('ctx_fever')) {
    return { triageLevel: 5, department: routeRulesDepartment(f, age), redFlags: [...redFlags], vitalRules: [] };
  }
  return { triageLevel: 4, department: routeRulesDepartment(f, age), redFlags: [...redFlags], vitalRules: [] };
}

function routeRulesDepartment(f: Record<string, number | boolean>, age: number): string {
  const has = (key: string) => Boolean(f[key]);
  if (has('dept_obs_gynaec') || has('ctx_pregnancy') || has('is_pregnant')) return 'Obstetrics & Gynaecology';
  if (has('dept_dental')) return 'Dental';
  if (has('dept_ophtho')) return 'Ophthalmology';
  if (has('dept_ent')) return 'ENT';
  if (has('dept_derma')) return 'Dermatology';
  if (has('dept_ortho')) return 'Orthopaedics';
  if (has('dept_surgery')) return 'General Surgery';
  if (has('dept_psychiatry')) return 'Psychiatry';
  if (has('dept_pulmo_tb')) return 'Pulmonology/Chest & TB';
  if (has('dept_cardiology')) return 'Cardiology';
  if (age < 12 && (has('ctx_fever') || has('ctx_diarrhoea') || has('ctx_vomiting') || has('rf_resp_distress'))) return 'Paediatrics';
  return 'General Medicine';
}
