import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  C5AdherenceLogDoc,
  C5AlertDoc,
  C5AmbulanceRequestDoc,
  C5AppointmentDoc,
  C5AuditLogDoc,
  C5CarePlanSummaryDoc,
  C5DoctorDoc,
  C5HouseholdDoc,
  C5OverrideDoc,
  C5PatientDoc,
  C5QueueDoc,
  C5ReadmissionDoc,
  C5SelfCheckDoc,
  C5TriageDoc,
  C5UserDoc,
  C5VisitDoc,
} from './c5DomainLogic';
import type { SupportedLanguage, UserRole } from '../types';

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function safeId(raw: string, maxLen = 128): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, maxLen);
  return cleaned || `id-${Date.now()}`;
}

/**
 * Fetches or creates the authenticated Firebase user's `users/{uid}` profile.
 * Non-admins creating their own doc are strictly locked to role `'Patient'` with empty `linkedPatientIds`.
 */
export async function syncFirebaseUserProfile(params: {
  uid: string;
  name: string;
  email: string;
  isBootstrappedAdmin: boolean;
}): Promise<C5UserDoc> {
  const path = `users/${params.uid}`;
  try {
    const ref = doc(db, 'users', params.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<C5UserDoc>;
      return {
        uid: params.uid,
        name: data.name || params.name,
        email: data.email || params.email,
        role: (data.role as UserRole) || (params.isBootstrappedAdmin ? 'Admin' : 'Patient'),
        linkedPatientIds: Array.isArray(data.linkedPatientIds) ? data.linkedPatientIds : [],
        language: (data.language as SupportedLanguage) || 'en',
        active: data.active ?? true,
        createdAt: new Date().toISOString(),
      };
    }

    const assignedRole: UserRole = params.isBootstrappedAdmin ? 'Admin' : 'Patient';
    await setDoc(ref, {
      uid: params.uid,
      name: clampString(params.name || 'GH User', 120),
      email: clampString(params.email, 160),
      role: assignedRole,
      linkedPatientIds: [],
      language: 'en',
      active: true,
      createdAt: serverTimestamp(),
    });

    return {
      uid: params.uid,
      name: clampString(params.name || 'GH User', 120),
      email: clampString(params.email, 160),
      role: assignedRole,
      linkedPatientIds: [],
      language: 'en',
      active: true,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function updateUserRoleAdminFirestore(
  targetUid: string,
  updates: { role: UserRole; linkedPatientIds: string[]; active: boolean },
): Promise<void> {
  if (!auth.currentUser) return;
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: updates.role,
      linkedPatientIds: updates.linkedPatientIds.slice(0, 25),
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertDoctorFirestore(doctor: C5DoctorDoc): Promise<void> {
  if (!auth.currentUser) return;
  const doctorId = safeId(doctor.doctorId, 64);
  const path = `doctors/${doctorId}`;
  try {
    await setDoc(doc(db, 'doctors', doctorId), {
      doctorId,
      name: clampString(doctor.name, 120),
      department: clampString(doctor.department, 64),
      lat: doctor.lat,
      lng: doctor.lng,
      schedule: doctor.schedule.slice(0, 40),
      isPlaceholder: doctor.isPlaceholder,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createAppointmentFirestore(appt: C5AppointmentDoc): Promise<void> {
  if (!auth.currentUser) return;
  const path = `appointments/${appt.apptId}`;
  try {
    await setDoc(doc(db, 'appointments', appt.apptId), {
      apptId: appt.apptId,
      patientId: safeId(appt.patientId),
      doctorId: safeId(appt.doctorId, 64),
      slotDate: clampString(appt.slotDate, 16),
      slotKey: clampString(appt.slotKey, 16),
      slotStart: clampString(appt.slotStart, 40),
      status: appt.status,
      bookedByUid: safeId(auth.currentUser.uid),
      notes: clampString(appt.notes || '', 500),
      authorizedUids: [auth.currentUser.uid, appt.patientId].slice(0, 25),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cancelAppointmentFirestore(apptId: string): Promise<void> {
  if (!auth.currentUser) return;
  const path = `appointments/${apptId}`;
  try {
    await updateDoc(doc(db, 'appointments', apptId), {
      status: 'Cancelled',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function writeTriageAndQueueFirestore(params: {
  patient: C5PatientDoc;
  visit: C5VisitDoc;
  triage: C5TriageDoc;
  queue: C5QueueDoc;
  override?: C5OverrideDoc;
  auditLog?: C5AuditLogDoc;
  isAdminActor: boolean;
}): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const path = `triage/${params.triage.triageId}`;
  try {
    const batch = writeBatch(db);
    const auditId = params.auditLog?.auditId || `aud-${Date.now()}`;

    if (params.isAdminActor || params.auditLog) {
      batch.set(doc(db, 'auditLogs', auditId), {
        actorId: uid,
        action: clampString(params.auditLog?.action || 'Triage Write', 120),
        targetId: safeId(params.triage.triageId),
        at: serverTimestamp(),
        ip: '127.0.0.1',
        details: clampString(params.auditLog?.details || 'Triage recorded', 1000),
      });
    }

    batch.set(doc(db, 'patients', safeId(params.patient.patientId)), {
      patientId: safeId(params.patient.patientId),
      name: clampString(params.patient.name, 120),
      age: params.patient.age,
      sex: params.patient.sex,
      phoneMasked: clampString(params.patient.phoneMasked, 24),
      conditions: params.patient.conditions.slice(0, 30),
      medications: params.patient.medications.slice(0, 40),
      isSynthetic: params.patient.isSynthetic,
      authorizedUids: [uid],
      ...(params.isAdminActor ? { auditLogId: auditId } : {}),
    });

    batch.set(doc(db, 'visits', safeId(params.visit.visitId)), {
      visitId: safeId(params.visit.visitId),
      patientId: safeId(params.patient.patientId),
      arrivedAt: serverTimestamp(),
      status: params.visit.status,
      assignedDoctorId: clampString(params.visit.assignedDoctorId, 128),
      consultationNotes: clampString(params.visit.consultationNotes, 4000),
      authorizedUids: [uid],
      ...(params.isAdminActor ? { auditLogId: auditId } : {}),
    });

    batch.set(doc(db, 'triage', safeId(params.triage.triageId)), {
      triageId: safeId(params.triage.triageId),
      visitId: safeId(params.visit.visitId),
      vitalsRaw: params.triage.vitalsRaw,
      vitalsClean: params.triage.vitalsClean,
      complaintText: clampString(params.triage.complaintText, 2000),
      tagsLocal: params.triage.tagsLocal.slice(0, 30),
      tagsGemini: params.triage.tagsGemini.slice(0, 30),
      level: params.triage.level,
      department: clampString(params.triage.department, 64),
      redFlags: params.triage.redFlags.slice(0, 25),
      reasons: params.triage.reasons.slice(0, 25),
      abstained: params.triage.abstained,
      ruleIds: params.triage.ruleIds.slice(0, 25),
      modelScore: params.triage.modelScore,
      createdBy: uid,
      latencyMs: params.triage.latencyMs,
      authorizedUids: [uid],
      ...(params.isAdminActor ? { auditLogId: auditId } : {}),
    });

    batch.set(doc(db, 'queue', safeId(params.queue.visitId)), {
      visitId: safeId(params.queue.visitId),
      level: params.queue.level,
      department: clampString(params.queue.department, 64),
      since: serverTimestamp(),
      status: params.queue.status,
      assignedDoctorId: clampString(params.queue.assignedDoctorId, 128),
      patientName: clampString(params.queue.patientName, 120),
      token: clampString(params.queue.token, 32),
      authorizedUids: [uid],
    });

    if (params.override) {
      batch.set(doc(db, 'overrides', safeId(params.override.overrideId)), {
        triageId: safeId(params.triage.triageId),
        fromLevel: params.override.fromLevel,
        toLevel: params.override.toLevel,
        reason: clampString(params.override.reason, 1000),
        nurseId: uid,
        at: serverTimestamp(),
        authorizedUids: [uid],
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCarePlanFirestore(params: {
  summary: C5CarePlanSummaryDoc;
  isAdminActor: boolean;
  auditReason?: string;
}): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const summaryId = safeId(params.summary.summaryId);
  const path = `dischargeSummaries/${summaryId}`;
  try {
    const batch = writeBatch(db);
    const auditId = `aud-${Date.now()}`;
    if (params.isAdminActor) {
      batch.set(doc(db, 'auditLogs', auditId), {
        actorId: uid,
        action: 'Discharge Summary / Care Plan Updated by Admin',
        targetId: summaryId,
        at: serverTimestamp(),
        ip: '127.0.0.1',
        details: clampString(params.auditReason || 'Admin care plan edit', 1000),
      });
    }

    const payload = {
      summaryId,
      patientId: safeId(params.summary.patientId),
      ...(params.summary.visitId ? { visitId: safeId(params.summary.visitId) } : {}),
      doctorId: uid,
      medicines: params.summary.medicines.slice(0, 30),
      followUp: params.summary.followUp.slice(0, 20),
      warningSigns: params.summary.warningSigns.slice(0, 20),
      language: params.summary.language,
      verified: params.summary.verified,
      faithfulnessNotes: params.summary.faithfulnessNotes.slice(0, 20),
      authorizedUids: [uid, params.summary.patientId].slice(0, 25),
      ...(params.isAdminActor ? { auditLogId: auditId } : {}),
    };

    batch.set(doc(db, 'dischargeSummaries', summaryId), payload);
    batch.set(doc(db, 'carePlans', summaryId), payload);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function logAdherenceFirestore(params: {
  entry: C5AdherenceLogDoc;
  missedAlert?: C5AlertDoc;
}): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const logId = safeId(params.entry.logId);
  const path = `adherenceLogs/${logId}`;
  try {
    await setDoc(doc(db, 'adherenceLogs', logId), {
      logId,
      patientId: safeId(params.entry.patientId),
      medicineId: safeId(params.entry.medicineId),
      medicineName: clampString(params.entry.medicineName, 120),
      dueAt: clampString(params.entry.dueAt, 64),
      ...(params.entry.takenAt ? { takenAt: clampString(params.entry.takenAt, 64) } : {}),
      status: params.entry.status,
      authorizedUids: [uid, params.entry.patientId].slice(0, 25),
    });

    if (params.missedAlert) {
      const alertId = safeId(params.missedAlert.alertId);
      await setDoc(doc(db, 'alerts', alertId), {
        alertId,
        type: params.missedAlert.type,
        patientId: safeId(params.missedAlert.patientId),
        severity: params.missedAlert.severity,
        message: clampString(params.missedAlert.message, 500),
        createdAt: serverTimestamp(),
        authorizedUids: [uid, params.missedAlert.patientId].slice(0, 25),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveHouseholdFirestore(household: C5HouseholdDoc): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const hhId = safeId(household.householdId);
  const path = `households/${hhId}`;
  try {
    await setDoc(doc(db, 'households', hhId), {
      householdId: hhId,
      ownerId: uid,
      headName: clampString(household.headName, 120),
      villageOrWard: clampString(household.villageOrWard, 120),
      memberCount: Math.max(1, Math.min(50, Math.round(household.memberCount))),
      highRiskFlag: household.highRiskFlag,
      followUpDue: clampString(household.followUpDue, 64),
      notes: clampString(household.notes, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveSelfCheckFirestore(check: C5SelfCheckDoc): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const checkId = safeId(check.checkId);
  const path = `selfChecks/${checkId}`;
  try {
    await setDoc(doc(db, 'selfChecks', checkId), {
      checkId,
      patientId: uid,
      complaintText: clampString(check.complaintText, 2000),
      suggestedDepartment: clampString(check.suggestedDepartment, 64),
      urgencyHint: clampString(check.urgencyHint, 120),
      abstained: check.abstained,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createAmbulanceRequestFirestore(req: C5AmbulanceRequestDoc): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const requestId = safeId(req.requestId);
  const path = `ambulanceRequests/${requestId}`;
  try {
    await setDoc(doc(db, 'ambulanceRequests', requestId), {
      requestId,
      patientId: safeId(req.patientId),
      lat: req.lat,
      lng: req.lng,
      status: req.status,
      etaMin: req.etaMin,
      authorizedUids: [uid, req.patientId].slice(0, 25),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeAmbulanceRequests(
  uid: string,
  onData: (items: C5AmbulanceRequestDoc[]) => void,
): Unsubscribe {
  const path = 'ambulanceRequests';
  const q = query(
    collection(db, path),
    where('authorizedUids', 'array-contains', uid),
    limit(20),
  );
  return onSnapshot(
    q,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (snap: any) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = snap.docs.map((d: any) => d.data() as C5AmbulanceRequestDoc);
      onData(rows);
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (err: unknown) => {
      handleFirestoreError(err, OperationType.LIST, path);
    },
  );
}

export async function fetchDoctorsFromFirestore(): Promise<C5DoctorDoc[]> {
  if (!auth.currentUser) return [];
  const path = 'doctors';
  try {
    const q = query(collection(db, path), where('isPlaceholder', 'in', [true, false]), limit(50));
    const snap = await getDocs(q);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return snap.docs.map((d: any) => d.data() as C5DoctorDoc);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ─── Contact Messages (V0.4) ─────────────────────────────────────────────────

export interface ContactMessageDoc {
  name: string;
  topic: string;
  message: string;
  consentGiven: true;
  submittedAt: string;
}

export async function submitContactMessage(input: {
  name: string;
  topic: string;
  message: string;
}): Promise<void> {
  const clamp = (s: string, max: number) => s.substring(0, max);
  const data: ContactMessageDoc = {
    name: clamp(input.name, 120),
    topic: clamp(input.topic, 40),
    message: clamp(input.message, 2000),
    consentGiven: true,
    submittedAt: new Date().toISOString(),
  };
  try {
    const ref = collection(db, 'contactMessages');
    await setDoc(doc(ref), { ...data, serverTimestamp: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'contactMessages');
    throw err;
  }
}
