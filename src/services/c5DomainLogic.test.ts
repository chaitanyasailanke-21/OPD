import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bookAppointmentSlot,
  buildAdminClinicalEditAudit,
  buildAppointmentDocId,
  computeModelMonitorMetrics,
  hasRoleCapability,
  maskPhone,
  redactTriageInternalsForCoordinator,
  runMedicineInteractionCheck,
  sortQueueByLevelAndWait,
  verifyDischargeSummaryFaithfulness,
  type C5AppointmentDoc,
  type C5OverrideDoc,
  type C5TriageDoc,
} from './c5DomainLogic.ts';

test('C4 permission matrix enforces Can do and Cannot do across all 7 roles', () => {
  // Patient
  assert.equal(hasRoleCapability('Patient', 'self_check'), true);
  assert.equal(hasRoleCapability('Patient', 'book_appointment'), true);
  assert.equal(hasRoleCapability('Patient', 'view_own_care_plan'), true);
  assert.equal(hasRoleCapability('Patient', 'log_own_medicines'), true);
  assert.equal(hasRoleCapability('Patient', 'view_other_patients'), false);
  assert.equal(hasRoleCapability('Patient', 'view_queue'), false);
  assert.equal(hasRoleCapability('Patient', 'view_staff_pages'), false);

  // Caregiver
  assert.equal(hasRoleCapability('Caregiver', 'view_linked_adherence_alerts'), true);
  assert.equal(hasRoleCapability('Caregiver', 'edit_clinical_records'), false);

  // Nurse
  assert.equal(hasRoleCapability('Nurse', 'run_triage'), true);
  assert.equal(hasRoleCapability('Nurse', 'manage_queue'), true);
  assert.equal(hasRoleCapability('Nurse', 'override_triage_with_reason'), true);
  assert.equal(hasRoleCapability('Nurse', 'run_medicine_check'), true);
  assert.equal(hasRoleCapability('Nurse', 'edit_users_or_rules'), false);

  // Doctor
  assert.equal(hasRoleCapability('Doctor', 'view_assigned_queue'), true);
  assert.equal(hasRoleCapability('Doctor', 'write_consultation_notes'), true);
  assert.equal(hasRoleCapability('Doctor', 'create_discharge_summary'), true);
  assert.equal(hasRoleCapability('Doctor', 'edit_users_or_rules'), false);

  // Care coordinator
  assert.equal(hasRoleCapability('Care coordinator', 'view_readmission_list'), true);
  assert.equal(hasRoleCapability('Care coordinator', 'log_coordinator_calls'), true);
  assert.equal(hasRoleCapability('Care coordinator', 'book_followup'), true);
  assert.equal(hasRoleCapability('Care coordinator', 'view_triage_internals'), false);

  // Health worker (ASHA/ANM)
  assert.equal(hasRoleCapability('Health worker (ASHA/ANM)', 'use_asha_companion'), true);
  assert.equal(hasRoleCapability('Health worker (ASHA/ANM)', 'manage_own_household_register'), true);
  assert.equal(hasRoleCapability('Health worker (ASHA/ANM)', 'view_hospital_records'), false);

  // Admin
  assert.equal(hasRoleCapability('Admin', 'manage_users'), true);
  assert.equal(hasRoleCapability('Admin', 'view_audit_log'), true);
  assert.equal(hasRoleCapability('Admin', 'view_model_monitor'), true);
  assert.equal(hasRoleCapability('Admin', 'edit_clinical_without_audit'), false);
});

test('appointments use deterministic doctorId_date_slot ID and prevent double-booking', () => {
  const expectedId = buildAppointmentDocId('doc-cardio-01', '2026-12-02', '1000');
  assert.equal(expectedId, 'doc-cardio-01_2026-12-02_1000');

  const existing: C5AppointmentDoc[] = [];
  const first = bookAppointmentSlot(existing, {
    patientId: 'pt-demo-patient',
    patientName: 'Asha Kumari',
    doctorId: 'doc-cardio-01',
    doctorName: 'Dr. Placeholder Cardiology',
    department: 'Cardiology',
    slotDate: '2026-12-02',
    slotKey: '1000',
    slotStart: '2026-12-02T10:00:00Z',
    bookedByUid: 'pt-demo-patient',
  });
  assert.equal(first.ok, true);
  if (first.ok) existing.push(first.appointment);

  const second = bookAppointmentSlot(existing, {
    patientId: 'pt-another',
    patientName: 'Another Patient',
    doctorId: 'doc-cardio-01',
    doctorName: 'Dr. Placeholder Cardiology',
    department: 'Cardiology',
    slotDate: '2026-12-02',
    slotKey: '1000',
    slotStart: '2026-12-02T10:00:00Z',
    bookedByUid: 'pt-another',
  });
  assert.equal(second.ok, false);
  if (!second.ok) {
    assert.match(second.error, /double-booking prevented/i);
  }
});

test('queue sorting orders strictly by acuity level then waiting time (since)', () => {
  const sorted = sortQueueByLevelAndWait([
    { visitId: 'v3', level: 3, since: '2026-11-29T09:00:00Z' },
    { visitId: 'v2-late', level: 2, since: '2026-11-29T09:15:00Z' },
    { visitId: 'v1', level: 1, since: '2026-11-29T09:30:00Z' },
    { visitId: 'v2-early', level: 2, since: '2026-11-29T08:45:00Z' },
  ]);
  assert.deepEqual(
    sorted.map(item => item.visitId),
    ['v1', 'v2-early', 'v2-late', 'v3'],
  );
});

test('discharge summary faithfulness check sets verified flag accurately', () => {
  const passRes = verifyDischargeSummaryFaithfulness({
    patientConditions: ['Hypertension'],
    patientBaselineMeds: ['Amlodipine'],
    medicines: [
      { medicineId: 'm1', name: 'Amlodipine', dosage: '5 mg', frequency: 'Once daily', duration: '30 days' },
    ],
    followUp: ['Follow up in Medicine OPD in 7 days'],
    warningSigns: ['Return immediately for chest pain or severe dizziness'],
  });
  assert.equal(passRes.verified, true);

  const failMissingWarning = verifyDischargeSummaryFaithfulness({
    patientConditions: ['Atrial Fibrillation'],
    patientBaselineMeds: ['Warfarin'],
    medicines: [
      { medicineId: 'm1', name: 'Warfarin', dosage: '5 mg', frequency: 'Once daily', duration: '30 days' },
      { medicineId: 'm2', name: 'Aspirin', dosage: '75 mg', frequency: 'Once daily', duration: '30 days' },
    ],
    followUp: ['INR check in 3 days'],
    warningSigns: [],
  });
  assert.equal(failMissingWarning.verified, false);
  assert.ok(failMissingWarning.faithfulnessNotes.some(n => /warning signs/i.test(n)));
  assert.ok(failMissingWarning.faithfulnessNotes.some(n => /interaction/i.test(n)));
});

test('medicine check, coordinator redaction, model monitor metrics, phone mask, and admin audit builder behave correctly', () => {
  const medCheck = runMedicineInteractionCheck({
    medicines: ['Warfarin', 'Aspirin'],
    conditions: ['Atrial Fibrillation'],
    complaintText: 'Passing black tarry stools today',
  });
  assert.equal(medCheck.hasIssues, true);
  assert.equal(medCheck.findings.length >= 2, true);

  const sampleTriage: C5TriageDoc = {
    triageId: 'tr-1',
    visitId: 'vis-1',
    patientId: 'pt-1',
    vitalsRaw: { temperatureC: '96', heartRate: '0' },
    vitalsClean: { temperatureC: undefined, heartRate: undefined },
    complaintText: 'Mild sore throat',
    tagsLocal: ['sore_throat_uri'],
    tagsGemini: [],
    level: 4,
    department: 'Outpatient',
    redFlags: [],
    reasons: ['Temperature 96C flagged'],
    abstained: true,
    ruleIds: ['RULE-TEMP-F-CHECK', 'RULE-ABSTAIN-IMPOSSIBLE'],
    modelScore: 42,
    createdBy: 'nurse-1',
    latencyMs: 18,
    createdAt: '2026-11-29T10:00:00Z',
  };

  const redacted = redactTriageInternalsForCoordinator(sampleTriage);
  assert.equal('vitalsRaw' in redacted, false);
  assert.equal('ruleIds' in redacted, false);
  assert.equal('modelScore' in redacted, false);

  const overrides: C5OverrideDoc[] = [
    {
      overrideId: 'ovr-1',
      triageId: 'tr-1',
      fromLevel: 4,
      toLevel: 2,
      reason: 'Visible pallor on nurse exam',
      nurseId: 'nurse-1',
      at: '2026-11-29T10:02:00Z',
    },
  ];
  const metrics = computeModelMonitorMetrics([sampleTriage], overrides);
  assert.equal(metrics.totalRuns, 1);
  assert.equal(metrics.abstentionRatePct, 100);
  assert.equal(metrics.overrideRatePct, 100);
  assert.equal(metrics.avgLatencyMs, 18);

  assert.equal(maskPhone('+91 98490 12345'), 'XXXXXX2345');

  const noReason = buildAdminClinicalEditAudit({
    actorId: 'adm-1',
    actorName: 'Admin',
    action: 'Update Patient',
    targetId: 'pt-1',
    reason: ' ',
  });
  assert.equal(noReason.ok, false);

  const withReason = buildAdminClinicalEditAudit({
    actorId: 'adm-1',
    actorName: 'Admin',
    action: 'Update Patient',
    targetId: 'pt-1',
    reason: 'Corrected demographic spelling after ID verification',
  });
  assert.equal(withReason.ok, true);
});
