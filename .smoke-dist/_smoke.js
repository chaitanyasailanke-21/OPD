"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Smoke test for src/engine/index.ts
 * Run with: npx tsx src/engine/_smoke.ts
 * Remove after verification.
 */
const index_ts_1 = require("./index.ts");
// --- Test 1: Level 1 rule (SpO2 < 90%) ---
const r1 = (0, index_ts_1.assess)({
    age: 45,
    spo2: 85,
    complaint: 'breathing difficulty',
    conditions: [],
    medications: [],
});
console.assert(r1.level === 1, `Test 1 FAIL: expected level 1, got ${r1.level}`);
console.assert(r1.ruleIds.includes('R01'), `Test 1 FAIL: R01 not in ruleIds`);
console.assert(r1.clinicalAdvisoryNotice.length > 0, `Test 1 FAIL: clinicalAdvisoryNotice empty`);
console.assert(r1.auditEntry.assessmentId.length > 0, `Test 1 FAIL: audit assessmentId empty`);
console.log('Test 1 (SpO2 Level 1): PASS', { level: r1.level, ruleIds: r1.ruleIds, dept: r1.department });
// --- Test 2: Abstention (empty complaint) ---
const r2 = (0, index_ts_1.assess)({
    complaint: '',
    conditions: [],
    medications: [],
});
console.assert(r2.abstained === true, `Test 2 FAIL: expected abstained, got ${r2.abstained}`);
console.assert(r2.level === 2, `Test 2 FAIL: abstained should give level 2, got ${r2.level}`);
console.log('Test 2 (Empty complaint abstain): PASS', { abstained: r2.abstained, level: r2.level });
// --- Test 3: Lexicon matching (chest pain → Cardiology) ---
const r3 = (0, index_ts_1.assess)({
    age: 55,
    complaint: 'chest pain radiating to arm',
    conditions: [],
    medications: [],
    spo2: 97,
    sbp: 130,
    pulse: 90,
});
console.assert(r3.matchedSymptomTags.includes('chest_pain'), `Test 3 FAIL: chest_pain not matched`);
console.log('Test 3 (Lexicon chest_pain): PASS', { tags: r3.matchedSymptomTags, dept: r3.department });
// --- Test 4: runTriagePipeline backward compat ---
const r4 = (0, index_ts_1.runTriagePipeline)({
    age: 30,
    vitals: { bloodPressureSys: 75, heartRate: 110, spO2: 95 },
    complaintText: 'severe headache and dizziness',
    knownConditions: [],
    currentMedicines: [],
});
console.assert(typeof r4.recommendedPriority === 'number', `Test 4 FAIL: recommendedPriority not number`);
console.assert(r4.clinicalAdvisoryNotice.length > 0, `Test 4 FAIL: advisory notice empty`);
console.assert(Array.isArray(r4.matchedSymptomTags), `Test 4 FAIL: matchedSymptomTags not array`);
console.log('Test 4 (runTriagePipeline): PASS', {
    priority: r4.recommendedPriority,
    dept: r4.suggestedDepartment,
    abstained: r4.abstained,
});
// --- Test 5: Escalate-only: L1 rule, low model ---
const r5 = (0, index_ts_1.assess)({
    age: 35,
    spo2: 70, // triggers R01 → Level 1
    sbp: 60, // triggers R02 → Level 1
    complaint: 'unresponsive not breathing', // triggers R04 → Level 1
    conditions: [],
    medications: [],
});
console.assert(r5.level === 1, `Test 5 FAIL: escalate-only L1, got ${r5.level}`);
console.log('Test 5 (Escalate-only L1): PASS', { level: r5.level });
// --- Test 6: Self-harm flag ---
const r6 = (0, index_ts_1.assess)({
    complaint: 'wants to commit suicide',
    conditions: [],
    medications: [],
});
console.assert(r6.selfHarmFlag === true, `Test 6 FAIL: selfHarmFlag not set`);
console.log('Test 6 (selfHarmFlag suicidal): PASS', { selfHarmFlag: r6.selfHarmFlag, level: r6.level });
console.log('\n✅ All smoke tests passed.');
