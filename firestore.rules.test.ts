import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Contract & Dirty Dozen Verification Suite
 *
 * Verifies that `firestore.rules` enforces:
 * - Global default-deny catch-all at top
 * - Every collection defined in firebase-blueprint.json
 * - All 12 "Dirty Dozen" invariants from security_spec.md
 * - Zero open reads/writes, strict key allowlists, verified email gates, and append-only protections
 */

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
  firestore: Record<string, unknown>;
};

test('firestore.rules covers every collection declared in firebase-blueprint.json and begins with global deny', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  const catchAllIdx = rulesText.indexOf('match /{document=**}');
  assert.ok(catchAllIdx > 0, 'Global safety net catch-all must exist');
  const firstCollectionIdx = rulesText.indexOf('match /users/{uid}');
  assert.ok(catchAllIdx < firstCollectionIdx, 'Global catch-all must appear before collection rules');

  for (const colPath of Object.keys(blueprint.firestore)) {
    const colName = colPath.split('/')[1];
    assert.ok(
      rulesText.includes(`match /${colName}/{`),
      `Collection /${colName} in firebase-blueprint.json must have an explicit match block in firestore.rules`,
    );
  }
});

test('Dirty Dozen #1 & #3: prevents self-assigned elevated roles and checks email_verified == true', () => {
  // Payload 1: non-admin user signup attempting role: "Admin"
  assert.match(rulesText, /incoming\(\)\.role\s*==\s*'Patient'/);
  assert.match(rulesText, /incoming\(\)\.linkedPatientIds\.size\(\)\s*==\s*0/);
  assert.match(rulesText, /incoming\(\)\.role\s*==\s*existing\(\)\.role/);
  // Payload 3: spoofed unverified admin email rejected
  assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesText, /isVerifiedUser\(\)/);
});

test('Dirty Dozen #2: prevents shadow/ghost field injection via hasAll + hasOnly + affectedKeys', () => {
  const requiredSchemas = [
    'isValidUserDoc',
    'isValidPatientDoc',
    'isValidVisitDoc',
    'isValidTriageDoc',
    'isValidOverrideDoc',
    'isValidQueueDoc',
    'isValidAppointmentDoc',
    'isValidDoctorDoc',
    'isValidCarePlanDoc',
    'isValidAdherenceDoc',
    'isValidAlertDoc',
    'isValidAmbulanceDoc',
    'isValidAuditDoc',
    'isValidHouseholdDoc',
    'isValidReadmissionDoc',
    'isValidSelfCheckDoc',
    'isValidCoordinatorCallDoc',
    'isValidBedDoc',
    'isValidLabSampleDoc',
    'isValidTransferDoc',
    'isValidPartnerHospitalDoc',
    'isValidHospitalSettingDoc',
  ];

  for (const fn of requiredSchemas) {
    assert.ok(rulesText.includes(`function ${fn}(`), `Missing schema validator ${fn}`);
  }
  assert.ok((rulesText.match(/\.hasOnly\(/g) || []).length >= 22, 'Every entity must enforce strict key allowlists');
  assert.ok((rulesText.match(/affectedKeys\(\)\.hasOnly\(/g) || []).length >= 13, 'Every update path must restrict affectedKeys');
});

test('Dirty Dozen #4, #5, #6, #7: enforces strict C4 isolation for Patient, Caregiver, Care coordinator, and Health worker', () => {
  // Patient cannot read other patients, queue, triage, readmissions, or auditLogs
  assert.match(rulesText, /match \/patients\/\{patientId\}[\s\S]*?patientId\s*==\s*request\.auth\.uid/);
  assert.match(rulesText, /match \/queue\/\{visitId\}[\s\S]*?allow get:[\s\S]*?isClinicalStaff\(\)/);

  // Caregiver is read-only on linked patients, adherenceLogs, and alerts only
  assert.match(rulesText, /isLinkedCaregiver\(patientId\)/);
  assert.match(rulesText, /isLinkedCaregiver\(existing\(\)\.patientId\)/);
  const patientsBlock = rulesText.slice(
    rulesText.indexOf('match /patients/{patientId}'),
    rulesText.indexOf('// ─── 3. visits'),
  );
  assert.doesNotMatch(patientsBlock, /allow (create|update):[\s\S]*?Caregiver/);

  // Care coordinator cannot read triage internals
  const triageBlock = rulesText.slice(
    rulesText.indexOf('match /triage/{triageId}'),
    rulesText.indexOf('match /overrides/{overrideId}'),
  );
  assert.doesNotMatch(triageBlock, /Care coordinator/);

  // Health worker (ASHA/ANM) scoped strictly to own households and excluded from hospital records
  assert.match(rulesText, /match \/households\/\{householdId\}[\s\S]*?existing\(\)\.ownerId\s*==\s*request\.auth\.uid/);
  const visitsBlock = rulesText.slice(
    rulesText.indexOf('match /visits/{visitId}'),
    rulesText.indexOf('// ─── 4. triage'),
  );
  assert.doesNotMatch(visitsBlock, /Health worker/);
});

test('Dirty Dozen #8, #9, #10: enforces immutable triage, mandatory override reason, append-only auditLogs, and Admin atomic audit entry', () => {
  // C6 starter: triage records are append-only (no update or delete; overrides live in /overrides)
  const triageMatchBlock = rulesText.slice(
    rulesText.indexOf('match /triage/{triageId}'),
    rulesText.indexOf('// ─── 5. overrides'),
  );
  assert.match(triageMatchBlock, /allow update, delete:\s*if false;/);

  // #8: Override requires non-empty reason (size >= 3 and not whitespace-only) and append-only
  const overrideBlock = rulesText.slice(
    rulesText.indexOf('function isValidOverrideDoc'),
    rulesText.indexOf('match /queue/{visitId}'),
  );
  assert.match(overrideBlock, /isNonEmptyString\(data\.reason,\s*3,\s*1000\)/);
  assert.match(overrideBlock, /allow update, delete:\s*if false;/);

  // #9: auditLogs strictly append-only even for Admins
  const auditBlock = rulesText.slice(
    rulesText.indexOf('function isValidAuditDoc'),
    rulesText.indexOf('match /households/{householdId}'),
  );
  assert.match(auditBlock, /allow update, delete:\s*if false;/);

  // #10: Admin editing clinical records requires atomic auditLogs entry via existsAfter + getAfter
  assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/auditLogs\/\$\(incoming\(\)\.auditLogId\)\)/);
  assert.match(rulesText, /getAfter\(\/databases\/\$\(database\)\/documents\/auditLogs\/\$\(incoming\(\)\.auditLogId\)\)\.data\.actorId\s*==\s*request\.auth\.uid/);
});

test('Dirty Dozen #11 & #12: prevents appointment double-booking and resource poisoning via bounded sizes & isValidId', () => {
  // #11: apptId must equal doctorId_slotDate_slotKey
  assert.match(rulesText, /apptId\s*==\s*data\.doctorId\s*\+\s*'_'\s*\+\s*data\.slotDate\s*\+\s*'_'\s*\+\s*data\.slotKey/);

  // #12: isValidId length & regex check and no open reads/writes anywhere
  assert.match(rulesText, /id\.size\(\)\s*<=\s*128\s*&&\s*id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  assert.doesNotMatch(rulesText, /allow (read|write|get|list):\s*if true/);
});

test('C6 Page-by-Page Rules: CareCoordinator, BedBoard/BedFinder, LabWorkflow, Transfers, PartnerHospitals, Settings & C6 lowercase roles', () => {
  // C6 lowercase role aliases supported alongside canonical Title Case roles
  for (const alias of ['patient', 'caregiver', 'nurse', 'doctor', 'coordinator', 'asha', 'admin']) {
    assert.ok(rulesText.includes(`'${alias}'`), `C6 role alias '${alias}' must be supported`);
  }

  // CareCoordinatorPage: coordinatorCalls is append-only (no update/delete) and excludes patients/patients' raw triage
  const coordCallsBlock = rulesText.slice(
    rulesText.indexOf('match /coordinatorCalls/{callId}'),
    rulesText.indexOf('// ─── 18. beds'),
  );
  assert.match(coordCallsBlock, /Care coordinator/);
  assert.match(coordCallsBlock, /allow update, delete:\s*if false;/);

  // BedBoardPage & BedFinderPage: beds restrict create/update to Bed Manager, Nurse, Doctor, or audited Admin
  const bedsBlock = rulesText.slice(
    rulesText.indexOf('match /beds/{bedId}'),
    rulesText.indexOf('// ─── 19. labSamples'),
  );
  assert.match(bedsBlock, /hasRole\('Bed Manager'\)/);
  assert.match(bedsBlock, /allow delete:\s*if false;/);

  // LabWorkflowPage: labSamples restricts mutations to Lab Technician, Nurse, Doctor, or audited Admin
  const labsBlock = rulesText.slice(
    rulesText.indexOf('match /labSamples/{sampleId}'),
    rulesText.indexOf('// ─── 20. transfers'),
  );
  assert.match(labsBlock, /hasRole\('Lab Technician'\)/);
  assert.match(labsBlock, /allow delete:\s*if false;/);

  // TransfersPage: must start at Pending Review and lock once Completed or Cancelled
  const transfersBlock = rulesText.slice(
    rulesText.indexOf('match /transfers/{transferId}'),
    rulesText.indexOf('// ─── 21. partnerHospitals'),
  );
  assert.match(transfersBlock, /incoming\(\)\.status\s*==\s*'Pending Review'/);
  assert.match(transfersBlock, /existing\(\)\.status\s*!=\s*'Completed'/);
  assert.match(transfersBlock, /existing\(\)\.status\s*!=\s*'Cancelled'/);

  // PartnerHospitalsPage: safe list query without get()/exists() inside allow list
  const partnersBlock = rulesText.slice(
    rulesText.indexOf('match /partnerHospitals/{hospitalId}'),
    rulesText.indexOf('// ─── 22. hospitalSettings'),
  );
  assert.match(partnersBlock, /allow list:\s*if isSignedIn\(\)\s*&&\s*existing\(\)\.acceptingTransfers is bool;/);

  // SettingsPage & ModelMonitorPage: Admin-only write with mandatory atomic auditLogs entry
  const settingsBlock = rulesText.slice(
    rulesText.indexOf('match /hospitalSettings/{settingId}'),
  );
  assert.match(settingsBlock, /allow create, update:[\s\S]*?isAdmin\(\)\s*&&\s*adminHasAuditEntry\(\)/);
  assert.match(settingsBlock, /allow delete:\s*if false;/);
});
