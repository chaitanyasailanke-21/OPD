import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchSymptomsLocally,
  runHardRules,
  runTriagePipeline,
  sanitizeGeminiTags,
  sanitizeVitals,
  scorePatientRisk,
  VALID_SYMPTOM_TAG_IDS,
} from '../engine/index';

test('Step 2: sanitizeVitals converts 0 to missing and never treats 0 as a real vital', () => {
  const result = sanitizeVitals({
    heartRate: 0,
    bloodPressureSys: '0',
    spO2: 0,
    respiratoryRate: 18,
    temperatureC: 37.0,
    gcs: 15,
  });

  assert.equal(result.sanitizedVitals.heartRate, undefined);
  assert.equal(result.sanitizedVitals.bloodPressureSys, undefined);
  assert.equal(result.sanitizedVitals.spO2, undefined);
  assert.equal(result.sanitizedVitals.respiratoryRate, 18);
  assert.ok(result.zeroedVitals.includes('Heart Rate'));
  assert.ok(result.zeroedVitals.includes('Pulse Oximetry (SpO2)'));
  assert.ok(result.warnings.some(w => w.includes('entered as 0') && w.includes('missing')));
});

test('Step 2: sanitizeVitals flags 96°C as impossible, checks as Fahrenheit (35.6°C), and keeps temperatureC undefined', () => {
  const result = sanitizeVitals({
    heartRate: 84,
    bloodPressureSys: 120,
    bloodPressureDia: 78,
    spO2: 98,
    respiratoryRate: 16,
    temperatureC: 96,
    gcs: 15,
  });

  assert.equal(result.sanitizedVitals.temperatureC, undefined);
  assert.ok(result.impossibleVitals.includes('Body Temperature'));
  assert.ok(result.fahrenheitCheck !== null);
  assert.equal(result.fahrenheitCheck?.enteredValue, 96);
  assert.equal(result.fahrenheitCheck?.convertedCelsius, 35.6);
  assert.ok(
    result.warnings.some(w => w.includes('96°C is impossible in Celsius') && w.includes('96°F = 35.6°C')),
  );
});

test('Step 2: sanitizeVitals rejects impossible diastolic >= systolic BP and out-of-range vitals', () => {
  const result = sanitizeVitals({
    heartRate: 400,
    bloodPressureSys: 100,
    bloodPressureDia: 120,
    spO2: 115,
    respiratoryRate: 16,
    temperatureC: 36.8,
  });

  assert.equal(result.sanitizedVitals.heartRate, undefined);
  assert.equal(result.sanitizedVitals.bloodPressureSys, undefined);
  assert.equal(result.sanitizedVitals.bloodPressureDia, undefined);
  assert.equal(result.sanitizedVitals.spO2, undefined);
  assert.ok(result.impossibleVitals.includes('Heart Rate'));
  assert.ok(result.impossibleVitals.includes('Blood Pressure'));
  assert.ok(result.impossibleVitals.includes('Pulse Oximetry (SpO2)'));
});

test('Step 3 & Step 5: critical hard rule locks urgency floor and risk model cannot lower it', () => {
  const hard = runHardRules({
    age: 29,
    vitals: {
      heartRate: 88,
      bloodPressureSys: 124,
      bloodPressureDia: 78,
      spO2: 98,
      respiratoryRate: 18,
      temperatureC: 36.9,
      gcs: 15,
    },
    tags: ['chest_pain'],
  });
  assert.equal(hard.ruleBasedPriority, 2);

  // Isolated chest pain tag scores P3 in pure risk model (28 pts), which is lower urgency than P2
  const risk = scorePatientRisk({
    age: 29,
    vitals: {
      heartRate: 88,
      bloodPressureSys: 124,
      bloodPressureDia: 78,
      spO2: 98,
      respiratoryRate: 18,
      temperatureC: 36.9,
      gcs: 15,
    },
    tags: ['chest_pain'],
    knownConditions: [],
    currentMedicines: [],
  });
  assert.equal(risk.modelPriority, 3);

  const pipeline = runTriagePipeline({
    age: 29,
    vitals: {
      heartRate: 88,
      bloodPressureSys: 124,
      bloodPressureDia: 78,
      spO2: 98,
      respiratoryRate: 18,
      temperatureC: 36.9,
      gcs: 15,
    },
    complaintText: 'I have sharp chest pain for 20 minutes',
  });

  // Final recommendation remains locked at P2, never lowered to P3
  assert.equal(pipeline.ruleBasedPriority, 2);
  assert.equal(pipeline.modelPriority, 3);
  assert.equal(pipeline.recommendedPriority, 2);
  assert.ok(pipeline.warnings.some(w => w.includes('Safety lock active')));
});

test('Step 4: local lexicon is baseline and Gemini only adds valid tags from fixed list', () => {
  const local = matchSymptomsLocally('Crushing chest pain and I feel dizzy');
  assert.ok(local.includes('chest_pain'));
  assert.ok(local.includes('dizziness_vertigo'));

  const merged = sanitizeGeminiTags(
    ['shortness_of_breath', 'invented_hallucinated_tag', 'chest_pain', 123],
    local,
  );

  // Local tags remain untouched, valid fixed-list tag added once, invented tag dropped
  assert.deepEqual(merged.extraTags, ['shortness_of_breath']);
  assert.ok(merged.mergedTags.includes('chest_pain'));
  assert.ok(merged.mergedTags.includes('dizziness_vertigo'));
  assert.ok(merged.mergedTags.includes('shortness_of_breath'));
  assert.ok(merged.mergedTags.every(tag => VALID_SYMPTOM_TAG_IDS.includes(tag)));
});

test('Step 5: risk model incorporates known conditions and medicines to raise urgency', () => {
  const result = runTriagePipeline({
    age: 76,
    sex: 'Male',
    vitals: {
      heartRate: 96,
      bloodPressureSys: 102,
      bloodPressureDia: 66,
      spO2: 96,
      respiratoryRate: 20,
      temperatureC: 37.0,
      gcs: 15,
    },
    complaintText: 'I passed black tarry stools twice this morning and feel very dizzy',
    knownConditions: ['Atrial Fibrillation', 'Chronic Kidney Disease'],
    currentMedicines: ['Warfarin'],
  });

  assert.equal(result.recommendedPriority, 1);
  assert.ok(result.redFlags.some(f => f.toLowerCase().includes('blood thinner')));
  assert.ok(result.warnings.some(w => w.toLowerCase().includes('hemorrhage') || w.toLowerCase().includes('anticoagulant')));
  assert.ok(result.plainReasons.some(r => r.toLowerCase().includes('blood thinner')));
});

test('Step 6: abstention gate triggers "Cannot assess — send to nurse now" on 96°C impossible vital or missing vitals', () => {
  const tempAbstain = runTriagePipeline({
    age: 42,
    sex: 'Female',
    vitals: {
      heartRate: 88,
      bloodPressureSys: 118,
      bloodPressureDia: 76,
      spO2: 98,
      respiratoryRate: 16,
      temperatureC: 96,
      gcs: 15,
    },
    complaintText: 'Mild sore throat and chills since yesterday',
  });

  assert.equal(tempAbstain.abstained, true);
  assert.equal(tempAbstain.abstentionHeadline, 'Cannot assess — send to nurse now');
  assert.ok(tempAbstain.warnings.some(w => w.includes('96°F = 35.6°C')));

  const zeroVitalsAbstain = runTriagePipeline({
    age: 50,
    sex: 'Male',
    vitals: {
      heartRate: 0,
      bloodPressureSys: 0,
      spO2: 0,
      respiratoryRate: 18,
      temperatureC: 37.1,
      gcs: 15,
    },
    complaintText: 'Stomach pain after eating',
  });

  assert.equal(zeroVitalsAbstain.abstained, true);
  assert.equal(zeroVitalsAbstain.abstentionHeadline, 'Cannot assess — send to nurse now');
  assert.ok(zeroVitalsAbstain.abstentionReasons.some(r => r.includes('missing')));
});

test('Step 6 & 7: P1 resuscitation rule bypasses abstention and emits department, red flags, plain reasons', () => {
  const critical = runTriagePipeline({
    age: 68,
    sex: 'Male',
    vitals: {
      heartRate: 0,
      bloodPressureSys: '',
      spO2: 81,
      respiratoryRate: 38,
      temperatureC: '',
      gcs: 7,
    },
    complaintText: 'Unresponsive and barely breathing',
  });

  assert.equal(critical.abstained, false);
  assert.equal(critical.recommendedPriority, 1);
  assert.equal(critical.suggestedDepartment, 'Emergency');
  assert.ok(critical.redFlags.length >= 2);
  assert.ok(critical.plainReasons.length >= 2);
  assert.ok(critical.warnings.some(w => w.includes('entered as 0')));
});
