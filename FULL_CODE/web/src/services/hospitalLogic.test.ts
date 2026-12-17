import { test } from 'vitest';
import assert from 'node:assert/strict';
import { evaluateTriageCase, matchLocalBeds } from './hospitalLogic';
import { Bed } from '../types';

test('Triage logic assigns Level 1 for severe hemodynamic compromise', () => {
  const result = evaluateTriageCase({
    age: 62,
    symptoms: ['acute chest pain', 'sweating'],
    vitals: {
      heartRate: 148,
      bloodPressureSys: 68,
      bloodPressureDia: 40,
      spO2: 82,
      respiratoryRate: 36,
      temperatureC: 37.1,
      gcs: 7,
    },
  });

  assert.equal(result.level, 1);
  assert.ok(result.reasons.length > 0);
});

test('Triage logic identifies Level 2 from chest symptoms', () => {
  const result = evaluateTriageCase({
    age: 55,
    symptoms: ['crushing chest pain', 'diaphoresis'],
    vitals: {
      heartRate: 104,
      bloodPressureSys: 145,
      bloodPressureDia: 90,
      spO2: 90,
      respiratoryRate: 20,
      temperatureC: 36.8,
      gcs: 15,
    },
  });

  assert.equal(result.level, 2);
  assert.ok(result.redFlags.includes('RF_CHEST_PAIN_CARDIAC'));
});

test('Triage logic does not abstain when an informative complaint is present', () => {
  const result = evaluateTriageCase({
    age: 30,
    symptoms: ['mild rash'],
    vitals: {
      heartRate: 72,
    },
  });

  assert.notEqual(result.level, 'ABSTAIN');
  assert.equal(result.redFlags.length, 0);
});

test('Bed matching prioritizes available beds with matching care level and equipment', () => {
  const sampleBeds: Bed[] = [
    {
      id: 'b1',
      code: 'ICU-01',
      ward: 'ICU Unit',
      careLevel: 'ICU',
      specialty: 'Cardiology',
      equipment: ['Ventilator', 'Telemetry Monitor'],
      status: 'Available',
      lastUpdated: new Date().toISOString(),
    },
    {
      id: 'b2',
      code: 'ICU-02',
      ward: 'ICU Unit',
      careLevel: 'ICU',
      specialty: 'Trauma',
      equipment: ['Telemetry Monitor'],
      status: 'Available',
      lastUpdated: new Date().toISOString(),
    },
    {
      id: 'b3',
      code: 'MED-01',
      ward: 'Medical Ward',
      careLevel: 'General Medical',
      specialty: 'General',
      equipment: ['Oxygen Concentrator'],
      status: 'Occupied',
      lastUpdated: new Date().toISOString(),
    },
  ];

  const matches = matchLocalBeds(sampleBeds, {
    careLevel: 'ICU',
    requiredEquipment: ['Ventilator'],
  });

  assert.ok(matches.length > 0);
  assert.equal(matches[0].bed.id, 'b1');
  assert.equal(matches[0].isPerfectMatch, true);
  assert.ok(matches[0].score > matches[1].score);
});
