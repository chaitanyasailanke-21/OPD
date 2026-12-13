import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
vi.mock('../data/mockData', async importOriginal => ({
  ...(await importOriginal<typeof import('../data/mockData')>()),
  INITIAL_PATIENTS: (await import('../test-data/legacyServiceFixtures')).demoPatients,
}));
import { getPatients, registerPatientApi } from './patientService.ts';

test('getPatients gracefully falls back to synthetic mock data when backend is unreachable', async () => {
  const result = await getPatients();
  
  assert.ok(Array.isArray(result.data), 'Expected data to be an array of patients');
  assert.ok(result.data.length > 0, 'Expected at least one fallback patient');
  assert.equal(typeof result.timestamp, 'string');
  assert.equal(result.isLive, false, 'Expected isLive to be false when offline');
  assert.equal(result.source, 'demo_fallback');
});

test('getPatients correctly filters fallback mock data by department', async () => {
  const result = await getPatients(undefined, 'Emergency');
  
  assert.ok(result.data.length > 0);
  for (const patient of result.data) {
    assert.equal(patient.department, 'Emergency', `Expected department Emergency, got ${patient.department}`);
  }
});

test('getPatients correctly searches fallback mock data by name or MRN', async () => {
  const result = await getPatients('Rajesh');
  
  assert.ok(result.data.length >= 1);
  assert.match(result.data[0].name, /Rajesh/i);
});

test('registerPatientApi creates a valid synthetic patient with encounter and journey in fallback mode', async () => {
  const payload = {
    name: 'Savitri Devi',
    age: 62,
    gender: 'Female' as const,
    department: 'Cardiology' as const,
    chiefComplaint: 'Chest tightness and shortness of breath upon exertion',
    vitals: {
      heartRate: 88,
      bloodPressureSys: 142,
      bloodPressureDia: 90,
      spO2: 95,
      respiratoryRate: 18,
      temperatureC: 36.9
    },
    abhaId: '91-8844-1122-3344'
  };

  const response = await registerPatientApi(payload);

  assert.equal(response.data.name, 'Savitri Devi');
  assert.equal(response.data.age, 62);
  assert.equal(response.data.department, 'Cardiology');
  assert.match(response.data.mrn, /^MRN-2026-/);
  assert.equal(response.data.status, 'Triaged');
  assert.equal(response.data.clinicianReviewStatus, 'Pending Review');
  assert.ok(response.data.journey.length >= 2, 'Expected journey milestones');
  assert.equal(response.source, 'demo_fallback');
});
