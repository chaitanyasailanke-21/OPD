/** Synthetic DEMO-only fixtures for fallback service unit tests. */
import type { Bed, LabSample, Patient, QueueItem } from '../types';

export const demoBeds: Bed[] = [
  { id: 'b-ed-04', code: 'ICU-04', ward: 'Demo ICU', careLevel: 'ICU', specialty: 'General', equipment: ['Ventilator'], status: 'Available', lastUpdated: '2026-01-01T00:00:00Z' },
  { id: 'b-ed-02', code: 'ED-02', ward: 'Demo Emergency', careLevel: 'General Medical', specialty: 'General', equipment: ['Oxygen Concentrator'], status: 'Occupied', lastUpdated: '2026-01-01T00:00:00Z' },
  { id: 'b-demo-stale', code: 'MED-A-03', ward: 'Demo Medical', careLevel: 'General Medical', specialty: 'Internal Medicine', equipment: ['Oxygen Concentrator'], status: 'Unknown/Stale', staleFeedAlert: true, lastUpdated: '2026-01-01T00:00:00Z' },
];

export const demoPatients: Patient[] = [{
  id: 'pt-demo-001', mrn: 'MRN-DEMO-001', name: 'DEMO Rajesh Example', age: 45,
  gender: 'Male', department: 'Emergency', arrivalTime: 'DEMO 09:00', chiefComplaint: 'DEMO fever',
  vitals: { heartRate: 88, bloodPressureSys: 120, bloodPressureDia: 80, spO2: 98, respiratoryRate: 16, temperatureC: 37 },
  acuityPriority: 3, status: 'Triaged', clinicianReviewStatus: 'Pending Review', journey: [],
}];

export const demoQueues: QueueItem[] = [
  { id: 'q-opd-01', token: 'OPD-DEMO-001', queueType: 'OPD', patientId: 'pt-demo-001', patientName: 'DEMO Rajesh Example', priority: 3, arrivalTime: 'DEMO 09:00', stage: 'Waiting Call', estimatedWaitMins: 10, assignedDoctorOrStation: 'Demo Desk 1', status: 'Active' },
  { id: 'q-opd-02', token: 'OPD-DEMO-002', queueType: 'OPD', patientId: 'pt-demo-002', patientName: 'DEMO Asha Example', priority: 2, arrivalTime: 'DEMO 09:05', stage: 'Waiting Call', estimatedWaitMins: 5, assignedDoctorOrStation: 'Demo Desk 2', status: 'Fast-Track' },
  { id: 'q-lab-01', token: 'LAB-DEMO-001', queueType: 'Diagnostic Lab', patientId: 'pt-demo-001', patientName: 'DEMO Rajesh Example', priority: 3, arrivalTime: 'DEMO 09:10', stage: 'Under Investigation', estimatedWaitMins: 12, assignedDoctorOrStation: 'Demo Lab', status: 'Active' },
];

export const demoLabSamples: LabSample[] = [{
  id: 'ls-05', sampleCode: 'DEMO-LS-005', patientId: 'pt-demo-001', patientName: 'DEMO Rajesh Example',
  testName: 'CBC (Hematology)', orderedAt: '2026-01-01T09:00:00Z', stage: 'Processing',
  priority: 'Urgent', elapsedMins: 45, targetMins: 30, isBottleneck: true,
}];
