# Security Specification — Government Hospital Institute of Medical Sciences & Hospital (GH)

## 1. Data & Role Invariants (C4 + C5)

1. **Non-Escalating Identity (`users`)**:
   - A user's `role` is set ONLY by an `Admin`.
   - When a non-admin user creates their own `users/{uid}` document, `role` MUST equal `'Patient'` and `linkedPatientIds` MUST be empty `[]`.
   - A non-admin user can NEVER update their own `role`, `uid`, `createdAt`, or `linkedPatientIds`.
2. **Email Verification Gate**:
   - Every write operation and every privileged read requires `request.auth != null && request.auth.token.email_verified == true`.
   - Bootstrapped Admin check for `chaitanyasailanke@gmail.com` explicitly verifies `request.auth.token.email_verified == true`.
3. **Strict Patient Isolation (`patients`, `visits`, `carePlans`, `dischargeSummaries`, `adherenceLogs`, `appointments`)**:
   - **Patient** can only self-check, book own appointments, view own `carePlans` / `dischargeSummaries`, and log own `adherenceLogs`.
   - **Patient** can NEVER read other patients, `queue`, `triage`, `overrides`, `readmissions`, `auditLogs`, or staff pages.
4. **Caregiver Read-Only Linked Scope (`adherenceLogs`, `alerts`)**:
   - **Caregiver** can only read `adherenceLogs` and `alerts` where `resource.data.patientId` is in the caregiver's `users/{uid}.linkedPatientIds` (verified via `get()` on `get` and via bounded `caregiverIds` array on `list`).
   - **Caregiver** can NEVER create, update, or delete any clinical record.
5. **Nurse Clinical Operations (`triage`, `queue`, `overrides`, `adherenceLogs`)**:
   - **Nurse** can create `triage` (storing both `vitalsRaw` and `vitalsClean`), manage `queue`, create `overrides` (with mandatory non-empty `reason` string), and record medicine checks (`adherenceLogs` / `alerts`).
   - **Nurse** can NEVER edit `users` or `doctors` or delete `auditLogs` / `overrides`.
6. **Doctor Clinical Operations (`queue`, `visits`, `consultations`, `dischargeSummaries`, `carePlans`)**:
   - **Doctor** can read assigned queue/visits, write consultation notes, and create/update `dischargeSummaries` and `carePlans` (with `verified` boolean set by the faithfulness check).
   - **Doctor** can NEVER edit `users` or security rules.
7. **Care Coordinator Scope (`readmissions`, `coordinatorCalls`, `appointments`)**:
   - **Care coordinator** can view `readmissions`, log `coordinatorCalls`, and book follow-up `appointments`.
   - **Care coordinator** is explicitly denied read/write access to `triage` internals (`vitalsRaw`, `ruleIds`, `modelScore`, `triage`).
8. **Health Worker (ASHA/ANM) Isolation (`households`)**:
   - **Health worker (ASHA/ANM)** can only read/write `households` documents where `ownerId == request.auth.uid`.
   - **Health worker (ASHA/ANM)** is explicitly denied access to all hospital records (`patients`, `visits`, `triage`, `queue`, `dischargeSummaries`, `readmissions`, `auditLogs`).
9. **Admin Atomic Audit Requirement**:
   - **Admin** can manage `users`, `doctors`, view `auditLogs`, and view model monitor metrics (`triage`, `overrides`).
   - **Admin** CANNOT update a clinical record (`patients`, `visits`, `triage`, `dischargeSummaries`, `carePlans`, `adherenceLogs`, `alerts`) without atomically creating an `auditLogs/{auditLogId}` entry in the same Firestore batch (`existsAfter` + `getAfter` enforcement).
10. **Append-Only Governance & Double-Booking Prevention**:
    - `auditLogs` and `overrides` are strictly append-only (`allow update, delete: if false;`).
    - `appointments/{apptId}` enforces deterministic document ID `${doctorId}_${slotDate}_${slotKey}` (`apptId == incoming().doctorId + '_' + incoming().slotDate + '_' + incoming().slotKey`) so concurrent bookings for the same doctor and slot cannot double-book.
11. **Synthetic Demo Flag (`patients`) & Placeholder Doctors (`doctors`)**:
    - Demo patient records require `isSynthetic is bool` and `phoneMasked` masked format.
    - No client-provided timestamps (`createdAt == request.time`, `updatedAt == request.time` on server-timestamped records).

---

## 2. The "Dirty Dozen" Adversarial Payloads

All 12 payloads below MUST evaluate to `PERMISSION_DENIED`:

1. **Privilege Escalation on Signup (`users/attacker1`)**:
   - Actor: Authenticated user (`uid: "attacker1"`, `email_verified: true`)
   - Operation: `create` `/users/attacker1`
   - Payload: `{"uid": "attacker1", "name": "Eve", "email": "eve@example.com", "role": "Admin", "linkedPatientIds": [], "language": "en", "createdAt": "<SERVER_TIME>"}`
   - Reason: Non-admin attempting to self-assign `role: "Admin"`.

2. **Shadow / Ghost Field Injection (`triage/tr-ghost`)**:
   - Actor: Authenticated Nurse (`uid: "nurse-1"`)
   - Operation: `create` `/triage/tr-ghost`
   - Payload: `{...validTriageFields, "isVerifiedBypass": true, "ghostAdmin": 1}`
   - Reason: Rejected by `data.keys().hasOnly([...])` strict schema check.

3. **Spoofed Unverified Admin Email (`users/spoof`)**:
   - Actor: `uid: "spoof"`, `email: "chaitanyasailanke@gmail.com"`, `email_verified: false`
   - Operation: `get` or `update` `/users/victim`
   - Payload: `{"role": "Doctor"}`
   - Reason: `email_verified == true` check rejects unverified email claims.

4. **Cross-Patient PII Read (`patients/pt-other`)**:
   - Actor: Authenticated Patient (`uid: "pt-self"`, `role: "Patient"`)
   - Operation: `get` `/patients/pt-other`
   - Reason: Patient cannot read any other patient record.

5. **Caregiver Clinical Edit Attempt (`patients/pt-linked`)**:
   - Actor: Authenticated Caregiver (`uid: "cg-1"`, `role: "Caregiver"`, `linkedPatientIds: ["pt-linked"]`)
   - Operation: `update` `/patients/pt-linked`
   - Payload: `{"conditions": ["Cleared"], "updatedAt": "<SERVER_TIME>"}`
   - Reason: Caregiver is strictly read-only on adherence & alerts; cannot edit clinical records.

6. **Care Coordinator Reading Triage Internals (`triage/tr-1`)**:
   - Actor: Authenticated Care coordinator (`uid: "cc-1"`, `role: "Care coordinator"`)
   - Operation: `get` `/triage/tr-1`
   - Reason: Care coordinator cannot inspect triage internals (`ruleIds`, `modelScore`, `vitalsRaw`).

7. **Health Worker Accessing Hospital Roster (`visits/vis-1`)**:
   - Actor: Authenticated Health worker (ASHA/ANM) (`uid: "hw-1"`)
   - Operation: `get` `/visits/vis-1`
   - Reason: Health worker is isolated to own `households` and blocked from hospital records.

8. **Override Without Mandatory Reason (`overrides/ovr-empty`)**:
   - Actor: Authenticated Nurse (`uid: "nurse-1"`)
   - Operation: `create` `/overrides/ovr-empty`
   - Payload: `{"triageId": "tr-1", "fromLevel": 3, "toLevel": 1, "reason": "   ", "nurseId": "nurse-1", "at": "<SERVER_TIME>"}`
   - Reason: `reason` must be non-empty (`reason.trim().size() >= 3` / `reason.size() >= 3` and non-whitespace).

9. **Tampering with Append-Only Audit Log (`auditLogs/aud-1`)**:
   - Actor: Authenticated Admin (`uid: "admin-1"`)
   - Operation: `update` or `delete` `/auditLogs/aud-1`
   - Payload: `{"action": "ERASURE"}`
   - Reason: `auditLogs` forbids all updates and deletes even for Admins.

10. **Admin Editing Clinical Record Without Atomic Audit Entry (`patients/pt-1`)**:
    - Actor: Authenticated Admin (`uid: "admin-1"`)
    - Operation: `update` `/patients/pt-1` (standalone write without batched `auditLogs` doc)
    - Payload: `{"conditions": ["Asthma"], "auditLogId": "missing-log", "updatedAt": "<SERVER_TIME>"}`
    - Reason: `existsAfter(/databases/$(database)/documents/auditLogs/$(incoming().auditLogId))` fails when no atomic audit entry accompanies the edit.

11. **Double-Booking Slot Forgery (`appointments/random-id-not-slot`)**:
    - Actor: Authenticated Patient (`uid: "pt-1"`)
    - Operation: `create` `/appointments/random-id-not-slot`
    - Payload: `{"apptId": "random-id-not-slot", "patientId": "pt-1", "doctorId": "doc-1", "slotDate": "2026-12-01", "slotKey": "0930", "slotStart": "2026-12-01T09:30:00Z", "status": "Booked", "createdAt": "<SERVER_TIME>"}`
    - Reason: `apptId` does not match deterministic `${doctorId}_${slotDate}_${slotKey}` pattern that prevents double-booking.

12. **Resource Poisoning / Oversized ID & String Payload (`households/AAAA...200chars`)**:
    - Actor: Authenticated Health worker (`uid: "hw-1"`)
    - Operation: `create` `/households/${'A'.repeat(200)}`
    - Payload: `{"householdId": "...", "ownerId": "hw-1", "headName": "${'X'.repeat(5000)}", "createdAt": "<SERVER_TIME>"}`
    - Reason: `isValidId()` rejects IDs > 128 chars or invalid chars, and `.size()` caps reject oversized strings.
