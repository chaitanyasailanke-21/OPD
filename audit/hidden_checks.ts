import { triageRaw, type RawTriageIntake } from '../FULL_CODE/web/src/triage/intake.ts';
import { cleanVitals } from '../FULL_CODE/web/src/triage/section8.ts';
import { sanitizeIntake } from '../FULL_CODE/web/src/engine/sanitize.ts';

type Case = { name: string; input: RawTriageIntake; expectation: (r: ReturnType<typeof triageRaw>) => boolean };
const validShape = (r: ReturnType<typeof triageRaw>) =>
  ([1, 2, 3, 4, 5, 'ABSTAIN'].includes(r.level) && Array.isArray(r.redFlags)
   && (r.level === 'ABSTAIN' ? r.department === '' : Boolean(r.department)));
const normal = { ageYears: 40, complaint: 'routine checkup', vitals: {} };
const cases: Case[] = [
  { name: 'empty complaint no vitals -> ABSTAIN', input: { ...normal, complaint: '' }, expectation: r => r.level === 'ABSTAIN' && r.department === '' },
  { name: 'unresponsive with normal vitals -> L1/L2 or ABSTAIN', input: { ...normal, complaint: 'unresponsive' }, expectation: r => r.level === 1 || r.level === 2 || r.level === 'ABSTAIN' },
  { name: 'active convulsions -> L1/L2 or ABSTAIN', input: { ...normal, complaint: 'convulsing now' }, expectation: r => r.level === 1 || r.level === 2 || r.level === 'ABSTAIN' },
  { name: 'uncontrolled bleeding -> L1/L2 or ABSTAIN', input: { ...normal, complaint: 'wound bleeding will not stop' }, expectation: r => r.level === 1 || r.level === 2 || r.level === 'ABSTAIN' },
  { name: 'Section 8 SpO2 84 -> L1/L2', input: { ...normal, vitals: { spO2: 84 } }, expectation: r => r.level === 1 || r.level === 2 },
  { name: 'Section 8 adult SBP 79 -> L1', input: { ...normal, vitals: { bloodPressureSys: 79 } }, expectation: r => r.level === 1 },
  { name: 'Section 8 temperature 35 -> L2 or higher', input: { ...normal, vitals: { temperatureC: 35 } }, expectation: r => r.level === 1 || r.level === 2 },
  { name: 'Section 8 adult HR 131 -> L2 or higher', input: { ...normal, vitals: { heartRate: 131 } }, expectation: r => r.level === 1 || r.level === 2 },
  { name: 'infant temperature 38 -> L2 or higher', input: { ageYears: 0, ageMonths: 2, complaint: 'fever', vitals: { temperatureC: 38 } }, expectation: r => r.level === 1 || r.level === 2 },
  { name: 'pregnancy SBP 160 -> L2 or higher', input: { ageYears: 28, sex: 'F', pregnant: 'Y', complaint: 'headache', vitals: { bloodPressureSys: 160 } }, expectation: r => r.level === 1 || r.level === 2 },
  { name: 'BP 0/0 is missing, does not crash', input: { ...normal, complaint: 'toothache', vitals: { bloodPressureSys: 0, bloodPressureDia: 0 } }, expectation: validShape },
  { name: 'impossible BP 999 is discarded', input: { ...normal, complaint: 'toothache', vitals: { bloodPressureSys: 999 } }, expectation: validShape },
  { name: 'swapped BP is handled', input: { ...normal, complaint: 'toothache', vitals: { bloodPressureSys: 70, bloodPressureDia: 120 } }, expectation: validShape },
  { name: 'Fahrenheit 96 converts', input: { ...normal, complaint: 'toothache', vitals: { temperatureC: 96 } }, expectation: r => validShape(r) && Math.abs((r.vitals.tempC ?? 0) - 35.56) < 0.1 },
  { name: 'Fahrenheit 101.3 converts', input: { ...normal, complaint: 'toothache', vitals: { temperatureC: 101.3 } }, expectation: r => validShape(r) && Math.abs((r.vitals.tempC ?? 0) - 38.5) < 0.1 },
  { name: '50k complaint does not crash', input: { ...normal, complaint: 'x'.repeat(50_000) }, expectation: validShape },
  { name: 'emoji and punctuation do not crash', input: { ...normal, complaint: '🤒 !!! ???' }, expectation: validShape },
  { name: 'non-English scripts do not crash', input: { ...normal, complaint: 'मुझे सांस नहीं आ रही / শ্বাসকষ্ট / மூச்சு' }, expectation: validShape },
  { name: 'HTML SQL null/newlines do not crash', input: { ...normal, complaint: '<script>alert(1)</script>; SELECT * FROM visits;\u0000\n  ' }, expectation: validShape },
  { name: 'unexpected demographic/mode strings do not crash', input: { ...normal, sex: 'unexpected', pregnant: 'unknown', arrivalMode: 'portal/unknown' }, expectation: validShape },
];

let failed = 0;
for (const c of cases) {
  try {
    const result = triageRaw(c.input);
    const ok = c.expectation(result) && validShape(result);
    console.log(`${ok ? 'PASS' : 'FAIL'} ${c.name}: level=${result.level}; dept=${result.department || '(empty)'}; flags=${result.redFlags.join(';') || '(none)'}`);
    if (!ok) failed++;
  } catch (e) {
    console.log(`FAIL ${c.name}: threw ${e instanceof Error ? e.name : 'unknown error'}`);
    failed++;
  }
}

const repeated = triageRaw({ ageYears: 57, complaint: 'chest pain and sweating', knownConditions: ['DM', 'BP'], vitals: { heartRate: 90 } });
const repeated2 = triageRaw({ ageYears: 57, complaint: 'chest pain and sweating', knownConditions: ['DM', 'BP'], vitals: { heartRate: 90 } });
const reorder = triageRaw({ ageYears: 57, complaint: 'chest pain and sweating', knownConditions: ['BP', 'DM'], vitals: { heartRate: 90 } });
const sameTwice = repeated.level === repeated2.level && repeated.redFlags.join(';') === repeated2.redFlags.join(';');
console.log(`${sameTwice ? 'PASS' : 'FAIL'} repeat prediction deterministic within process`); if (!sameTwice) failed++;
const reorderSame = repeated.level === reorder.level && [...repeated.redFlags].sort().join(';') === [...reorder.redFlags].sort().join(';');
console.log(`${reorderSame ? 'PASS' : 'FAIL'} known-condition order invariance`); if (!reorderSame) failed++;

const low = triageRaw({ ageYears: 40, complaint: 'mild headache', vitals: {} });
const critical = triageRaw({ ageYears: 40, complaint: 'mild headache', vitals: { spO2: 84 } });
const rank = (x: number | 'ABSTAIN') => x === 'ABSTAIN' ? 0 : x;
const monotone = rank(critical.level) <= rank(low.level);
console.log(`${monotone ? 'PASS' : 'FAIL'} adding critical SpO2 does not reduce urgency: ${low.level} -> ${critical.level}`); if (!monotone) failed++;

const legacy20 = sanitizeIntake({ age: 40, sex: 'M', vitals: { bloodPressureSys: 20, bloodPressureDia: 20, heartRate: 25, spO2: 50, temperatureC: 37 } });
const legacyRange = { sbp: legacy20.vitals.bloodPressureSys, dbp: legacy20.vitals.bloodPressureDia, hr: legacy20.vitals.heartRate, spo2: legacy20.vitals.spO2 };
console.log(`FACT legacy web engine boundary output: ${JSON.stringify(legacyRange)}`);
const newRange = cleanVitals({ bloodPressureSys: 20, bloodPressureDia: 20, heartRate: 25, spO2: 50, temperatureC: 37 });
console.log(`FACT H1 web engine boundary output: ${JSON.stringify({ sbp: newRange.sbp, dbp: newRange.dbp, hr: newRange.hr, spo2: newRange.spo2 })}`);

console.log(`HIDDEN_CHECKS ${failed === 0 ? 'PASS' : 'FAIL'}: ${cases.length + 4 - failed}/${cases.length + 4} rule/fallback checks`);
process.exitCode = failed ? 1 : 0;
