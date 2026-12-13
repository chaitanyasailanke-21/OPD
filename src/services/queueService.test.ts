import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
vi.mock('../data/mockData', async importOriginal => ({
  ...(await importOriginal<typeof import('../data/mockData')>()),
  INITIAL_QUEUES: (await import('../test-data/legacyServiceFixtures')).demoQueues,
  INITIAL_LAB_SAMPLES: (await import('../test-data/legacyServiceFixtures')).demoLabSamples,
}));
import { 
  getQueues, 
  createQueueItemApi, 
  updateQueueStageApi, 
  executeQueueActionApi, 
  getLabSamples, 
  updateLabStageApi 
} from './queueService.ts';

test('getQueues returns queue items with fallback metadata when offline', async () => {
  const result = await getQueues();

  assert.ok(Array.isArray(result.data), 'Expected queue data to be an array');
  assert.ok(result.data.length > 0, 'Expected at least one queue item in fallback');
  assert.equal(typeof result.timestamp, 'string');
  assert.equal(result.isLive, false);
  assert.equal(result.source, 'demo_fallback');
});

test('getQueues filters correctly by queueType (OPD, IPD Admission, Diagnostic Lab)', async () => {
  const opdResult = await getQueues('OPD');
  assert.ok(opdResult.data.length > 0);
  for (const item of opdResult.data) {
    assert.equal(item.queueType, 'OPD');
  }

  const labResult = await getQueues('Diagnostic Lab');
  assert.ok(labResult.data.length > 0);
  for (const item of labResult.data) {
    assert.equal(item.queueType, 'Diagnostic Lab');
  }
});

test('createQueueItemApi generates a valid queue token and assigns priority in fallback mode', async () => {
  const payload = {
    queueType: 'OPD' as const,
    patientName: 'Rukmini Bai',
    priority: 2,
    station: 'Room 2 — Dr. Neha Patel'
  };

  const response = await createQueueItemApi(payload);

  assert.equal(response.data.patientName, 'Rukmini Bai');
  assert.equal(response.data.queueType, 'OPD');
  assert.equal(response.data.priority, 2);
  assert.match(response.data.token, /^OPD-/);
  assert.equal(response.data.status, 'Fast-Track'); // P2 is fast-tracked
  assert.equal(response.source, 'demo_fallback');
});

test('updateQueueStageApi advances queue stage and completes item', async () => {
  const updateResult = await updateQueueStageApi('q-opd-01', 'Completed', 'Nurse Sunita', 'Nurse');

  assert.equal(updateResult.data.stage, 'Completed');
  assert.equal(updateResult.data.status, 'Completed');
  assert.equal(updateResult.data.estimatedWaitMins, 0);
});

test('executeQueueActionApi correctly triggers call_next and complete actions', async () => {
  const callResult = await executeQueueActionApi('q-opd-02', 'call_next', 'Dr. Archana Rao', 'Doctor');
  assert.equal(callResult.data.stage, 'In Consultation');
  assert.equal(callResult.data.status, 'Called');

  const completeResult = await executeQueueActionApi('q-opd-02', 'complete', 'Dr. Archana Rao', 'Doctor');
  assert.equal(completeResult.data.stage, 'Completed');
  assert.equal(completeResult.data.status, 'Completed');
});

test('getLabSamples returns specimen pipeline with bottleneck metrics in fallback mode', async () => {
  const allSamples = await getLabSamples();
  assert.ok(Array.isArray(allSamples.data));
  assert.ok(allSamples.data.length > 0);

  const bottleneckSamples = await getLabSamples(undefined, true);
  for (const sample of bottleneckSamples.data) {
    assert.equal(sample.isBottleneck, true);
  }
});

test('updateLabStageApi advances sample stage from Processing to Reporting and resolves bottleneck', async () => {
  const result = await updateLabStageApi('ls-05', 'Reporting', 'Tech Srinivas', 'Lab Technician', 'Analyzer batch cleared.');

  assert.equal(result.data.stage, 'Reporting');
  assert.equal(result.data.isBottleneck, false);
});
