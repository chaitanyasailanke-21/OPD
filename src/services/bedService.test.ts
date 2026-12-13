import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
vi.mock('../data/mockData', async importOriginal => ({
  ...(await importOriginal<typeof import('../data/mockData')>()),
  INITIAL_BEDS: (await import('../test-data/legacyServiceFixtures')).demoBeds,
}));
import { getBeds, updateBedStatusApi, reserveBedApi } from './bedService.ts';
import { matchLocalBeds } from './hospitalLogic.ts';

test('getBeds returns synthetic ward bed list with demo fallback metadata', async () => {
  const result = await getBeds();

  assert.ok(Array.isArray(result.data), 'Expected beds to be an array');
  assert.ok(result.data.length > 0, 'Expected at least one bed in dataset');
  assert.equal(typeof result.timestamp, 'string');
  assert.equal(result.isLive, false, 'Expected isLive to be false when offline');
  assert.equal(result.source, 'demo_fallback');
});

test('getBeds filters beds accurately by care level', async () => {
  const icuResult = await getBeds(undefined, 'ICU');

  assert.ok(icuResult.data.length > 0);
  for (const bed of icuResult.data) {
    assert.equal(bed.careLevel, 'ICU', `Expected care level ICU, got ${bed.careLevel}`);
  }
});

test('getBeds filters beds accurately by status', async () => {
  const availableResult = await getBeds(undefined, undefined, 'Available');

  assert.ok(availableResult.data.length > 0);
  for (const bed of availableResult.data) {
    assert.equal(bed.status, 'Available', `Expected status Available, got ${bed.status}`);
  }
});

test('updateBedStatusApi updates status and clears stale alerts on cleaning/available transition', async () => {
  const updateResult = await updateBedStatusApi('b-ed-04', 'Available', 'Bed Manager Anita', 'Bed Manager');

  assert.equal(updateResult.data.id, 'b-ed-04');
  assert.equal(updateResult.data.status, 'Available');
  assert.equal(updateResult.data.staleFeedAlert, false);
});

test('reserveBedApi reserves a bed and sets patient identifier', async () => {
  const reserveResult = await reserveBedApi('b-ed-02', 'Trauma Inflow', 'pt-999');

  assert.equal(reserveResult.data.id, 'b-ed-02');
  assert.equal(reserveResult.data.status, 'Reserved');
  assert.match(reserveResult.data.assignedPatientName || '', /Trauma Inflow/);
});

test('matchLocalBeds strictly excludes Unknown/Stale beds from confirmed available matches', async () => {
  const { data: allBeds } = await getBeds();

  // Find any stale beds
  const staleBeds = allBeds.filter(b => b.status === 'Unknown/Stale' || b.staleFeedAlert);
  assert.ok(staleBeds.length > 0, 'Expected test dataset to contain at least one Unknown/Stale bed');

  // Match beds requiring General Medical
  const matches = matchLocalBeds(allBeds, {
    careLevel: 'General Medical',
    specialty: 'Internal Medicine',
    requiredEquipment: ['Oxygen Concentrator'],
    mustBeAvailableNow: true,
  });

  // Verify none of the matches are Unknown/Stale
  for (const match of matches) {
    assert.notEqual(match.bed.status, 'Unknown/Stale', 'Stale beds must never be confirmed as available');
    assert.equal(match.bed.staleFeedAlert ?? false, false, 'Beds with stale feed alert must be excluded');
  }
});
