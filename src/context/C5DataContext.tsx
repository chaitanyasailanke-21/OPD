import React, { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { auth } from '../firebase';
import {
  SEED_ADHERENCE_LOGS,
  SEED_AMBULANCE_REQUESTS,
  SEED_APPOINTMENTS,
  SEED_C5_ALERTS,
  SEED_C5_AUDIT_LOGS,
  SEED_CARE_PLANS,
  SEED_DOCTORS,
  SEED_HOUSEHOLDS,
  SEED_OVERRIDES,
  SEED_PATIENTS,
  SEED_QUEUE,
  SEED_READMISSIONS,
  SEED_TRIAGE,
  SEED_USERS,
  SEED_VISITS,
} from '../data/c5SeedData';
import {
  type AdherenceStatus,
  bookAppointmentSlot,
  buildAdminClinicalEditAudit,
  type C5AdherenceLogDoc,
  type C5AlertDoc,
  type C5AmbulanceRequestDoc,
  type C5AppointmentDoc,
  type C5AuditLogDoc,
  type C5CarePlanSummaryDoc,
  type C5DoctorDoc,
  type C5HouseholdDoc,
  type C5OverrideDoc,
  type C5PatientDoc,
  type C5QueueDoc,
  type C5ReadmissionDoc,
  type C5SelfCheckDoc,
  type C5StructuredMedicine,
  type C5TriageDoc,
  type C5UserDoc,
  type C5VisitDoc,
  computeModelMonitorMetrics,
  maskPhone,
  type ModelMonitorMetrics,
  runMedicineInteractionCheck,
  sortQueueByLevelAndWait,
  verifyDischargeSummaryFaithfulness,
} from '../services/c5DomainLogic';
import {
  cancelAppointmentFirestore,
  createAmbulanceRequestFirestore,
  createAppointmentFirestore,
  fetchDoctorsFromFirestore,
  logAdherenceFirestore,
  saveCarePlanFirestore,
  saveHouseholdFirestore,
  saveSelfCheckFirestore,
  subscribeAmbulanceRequests,
  updateUserRoleAdminFirestore,
  upsertDoctorFirestore,
  writeTriageAndQueueFirestore,
} from '../services/firestoreService';
import { runTriagePipeline, type FullTriageEvaluation, type RawVitalInputs } from '../services/triageEngine';
import type { AcuityPriority, SupportedLanguage, UserRole } from '../types';
import { useAuth } from './AuthContext';

interface C5DataContextValue {
  c5Users: C5UserDoc[];
  c5Doctors: C5DoctorDoc[];
  c5Patients: C5PatientDoc[];
  c5Visits: C5VisitDoc[];
  c5Triage: C5TriageDoc[];
  c5Overrides: C5OverrideDoc[];
  c5Queue: C5QueueDoc[];
  c5Appointments: C5AppointmentDoc[];
  c5CarePlans: C5CarePlanSummaryDoc[];
  c5AdherenceLogs: C5AdherenceLogDoc[];
  c5Alerts: C5AlertDoc[];
  c5AmbulanceRequests: C5AmbulanceRequestDoc[];
  c5AuditLogs: C5AuditLogDoc[];
  c5Households: C5HouseholdDoc[];
  c5Readmissions: C5ReadmissionDoc[];
  c5SelfChecks: C5SelfCheckDoc[];
  modelMonitorMetrics: ModelMonitorMetrics;

  // Actions
  submitSelfCheck: (complaintText: string) => C5SelfCheckDoc;
  bookAppointment: (input: {
    patientId: string;
    patientName: string;
    doctorId: string;
    slotDate: string;
    slotKey: string;
    notes?: string;
  }) => { ok: true; appointment: C5AppointmentDoc } | { ok: false; error: string };
  cancelAppointment: (apptId: string) => void;
  logMedicineAdherence: (input: {
    patientId: string;
    medicineId: string;
    medicineName: string;
    status: AdherenceStatus;
  }) => C5AdherenceLogDoc;
  requestAmbulance: (input: { patientId: string; patientName: string; lat?: number; lng?: number }) => C5AmbulanceRequestDoc;
  advanceAmbulanceStatus: (requestId: string) => void;
  recordC5TriageAndQueue: (input: {
    patientName: string;
    age: number;
    sex: 'Female' | 'Male' | 'Other';
    phone?: string;
    conditions: string[];
    medications: string[];
    vitalsRaw: RawVitalInputs;
    complaintText: string;
    evaluation: FullTriageEvaluation;
    department: string;
    finalLevel: AcuityPriority;
    overridden: boolean;
    decisionReason: string;
    latencyMs: number;
    adminAuditReason?: string;
  }) => { ok: true; triageId: string; visitId: string } | { ok: false; error: string };
  runAndAlertMedicineCheck: (input: {
    patientId: string;
    patientName: string;
    medicines: string[];
    conditions: string[];
    complaintText?: string;
    createAlertOnIssue?: boolean;
  }) => ReturnType<typeof runMedicineInteractionCheck>;
  saveVisitConsultationNote: (input: {
    visitId: string;
    notes: string;
    status?: C5VisitDoc['status'];
    adminAuditReason?: string;
  }) => { ok: true } | { ok: false; error: string };
  createDischargeSummary: (input: {
    patientId: string;
    visitId?: string;
    medicines: C5StructuredMedicine[];
    followUp: string[];
    warningSigns: string[];
    language: SupportedLanguage;
    adminAuditReason?: string;
  }) => { ok: true; summary: C5CarePlanSummaryDoc } | { ok: false; error: string };
  updateReadmissionCall: (input: {
    readmissionId: string;
    callStatus: C5ReadmissionDoc['callStatus'];
    lastCallNote: string;
    followUpApptId?: string;
  }) => void;
  upsertHousehold: (input: {
    householdId?: string;
    headName: string;
    villageOrWard: string;
    memberCount: number;
    highRiskFlag: boolean;
    followUpDue: string;
    notes: string;
  }) => C5HouseholdDoc;
  adminUpdateUser: (input: {
    uid: string;
    role: UserRole;
    linkedPatientIds: string[];
    active: boolean;
  }) => void;
  adminSaveDoctorPlaceholder: (doctor: C5DoctorDoc) => void;
  acknowledgeC5Alert: (alertId: string) => void;
}

const C5DataContext = createContext<C5DataContextValue | undefined>(undefined);

export const C5DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  const [c5Users, setC5Users] = useState<C5UserDoc[]>(SEED_USERS);
  const [c5Doctors, setC5Doctors] = useState<C5DoctorDoc[]>(SEED_DOCTORS);
  const [c5Patients, setC5Patients] = useState<C5PatientDoc[]>(SEED_PATIENTS);
  const [c5Visits, setC5Visits] = useState<C5VisitDoc[]>(SEED_VISITS);
  const [c5Triage, setC5Triage] = useState<C5TriageDoc[]>(SEED_TRIAGE);
  const [c5Overrides, setC5Overrides] = useState<C5OverrideDoc[]>(SEED_OVERRIDES);
  const [rawQueue, setRawQueue] = useState<C5QueueDoc[]>(() => sortQueueByLevelAndWait(SEED_QUEUE));
  const [c5Appointments, setC5Appointments] = useState<C5AppointmentDoc[]>(SEED_APPOINTMENTS);
  const [c5CarePlans, setC5CarePlans] = useState<C5CarePlanSummaryDoc[]>(SEED_CARE_PLANS);
  const [c5AdherenceLogs, setC5AdherenceLogs] = useState<C5AdherenceLogDoc[]>(SEED_ADHERENCE_LOGS);
  const [c5Alerts, setC5Alerts] = useState<C5AlertDoc[]>(SEED_C5_ALERTS);
  const [c5AmbulanceRequests, setC5AmbulanceRequests] = useState<C5AmbulanceRequestDoc[]>(
    SEED_AMBULANCE_REQUESTS,
  );
  const [c5AuditLogs, setC5AuditLogs] = useState<C5AuditLogDoc[]>(SEED_C5_AUDIT_LOGS);
  const [c5Households, setC5Households] = useState<C5HouseholdDoc[]>(SEED_HOUSEHOLDS);
  const [c5Readmissions, setC5Readmissions] = useState<C5ReadmissionDoc[]>(SEED_READMISSIONS);
  const [c5SelfChecks, setC5SelfChecks] = useState<C5SelfCheckDoc[]>([]);

  const c5Queue = useMemo(() => sortQueueByLevelAndWait(rawQueue), [rawQueue]);
  const modelMonitorMetrics = useMemo(
    () => computeModelMonitorMetrics(c5Triage, c5Overrides),
    [c5Triage, c5Overrides],
  );

  // Sync Firebase user & realtime ambulance listener when Firebase Auth is active
  useEffect(() => {
    if (!user || user.authSource !== 'firebase' || !auth.currentUser) return;

    setC5Users(prev => {
      if (prev.some(u => u.uid === user.id)) return prev;
      return [
        {
          uid: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          linkedPatientIds: user.linkedPatientIds || [],
          language: user.language || 'en',
          active: user.active,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ];
    });

    void fetchDoctorsFromFirestore()
      .then(docs => {
        if (docs.length > 0) {
          setC5Doctors(prev => {
            const byId = new Map(prev.map(d => [d.doctorId, d]));
            for (const d of docs) byId.set(d.doctorId, d);
            return Array.from(byId.values());
          });
        }
      })
      .catch(() => {
        // Keep seeded placeholders if Firestore doctors collection has not been populated yet
      });

    const unsub = subscribeAmbulanceRequests(user.id, rows => {
      if (rows.length > 0) {
        setC5AmbulanceRequests(prev => {
          const map = new Map(prev.map(r => [r.requestId, r]));
          for (const r of rows) map.set(r.requestId, r);
          return Array.from(map.values());
        });
      }
    });

    return () => {
      unsub();
    };
  }, [user]);

  const appendAuditLog = (entry: Omit<C5AuditLogDoc, 'auditId' | 'at' | 'ip'>) => {
    const newEntry: C5AuditLogDoc = {
      ...entry,
      auditId: `caud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      at: new Date().toISOString(),
      ip: '127.0.0.1',
    };
    setC5AuditLogs(prev => [newEntry, ...prev]);
    return newEntry;
  };

  const submitSelfCheck = (complaintText: string): C5SelfCheckDoc => {
    const patientId = user?.id || 'usr-demo-patient';
    const evalRes = runTriagePipeline({
      age: 45,
      vitals: {},
      complaintText,
    });
    const guidance = evalRes.abstained
      ? [
          'Cannot safely assess from symptoms alone — please visit the Emergency or Outpatient reception desk or call 24/7 hospital helpline.',
          ...evalRes.abstentionReasons,
        ]
      : [
          `Advisory suggestion only (not a diagnosis): ${evalRes.suggestedDepartment} (${evalRes.priorityLabel}).`,
          ...evalRes.plainReasons.slice(0, 3),
        ];
    const check: C5SelfCheckDoc = {
      checkId: `sc-${Date.now()}`,
      patientId,
      complaintText: complaintText.trim(),
      suggestedDepartment: evalRes.suggestedDepartment,
      urgencyHint: evalRes.abstained ? 'Speak to a nurse / clinician now' : evalRes.priorityLabel,
      abstained: evalRes.abstained,
      guidance,
      createdAt: new Date().toISOString(),
    };
    setC5SelfChecks(prev => [check, ...prev]);
    if (user?.authSource === 'firebase') {
      void saveSelfCheckFirestore(check);
    }
    return check;
  };

  const bookAppointment = (input: {
    patientId: string;
    patientName: string;
    doctorId: string;
    slotDate: string;
    slotKey: string;
    notes?: string;
  }) => {
    const doctor = c5Doctors.find(d => d.doctorId === input.doctorId);
    if (!doctor) {
      return { ok: false as const, error: 'Selected doctor slot was not found.' };
    }
    const hh = input.slotKey.slice(0, 2);
    const mm = input.slotKey.slice(2, 4);
    const slotStart = `${input.slotDate}T${hh}:${mm}:00Z`;
    const res = bookAppointmentSlot(c5Appointments, {
      patientId: input.patientId,
      patientName: input.patientName,
      doctorId: doctor.doctorId,
      doctorName: doctor.name,
      department: doctor.department,
      slotDate: input.slotDate,
      slotKey: input.slotKey,
      slotStart,
      bookedByUid: user?.id || input.patientId,
      notes: input.notes?.trim(),
    });
    if (!res.ok) return res;

    setC5Appointments(prev => [res.appointment, ...prev]);
    appendAuditLog({
      actorId: user?.id || input.patientId,
      actorName: user?.name || input.patientName,
      actorRole: user?.role || 'Patient',
      action: 'Appointment Booked',
      targetId: res.appointment.apptId,
      details: `${doctor.name} on ${input.slotDate} (${hh}:${mm}) for ${input.patientName}`,
    });

    if (user?.authSource === 'firebase') {
      void createAppointmentFirestore(res.appointment);
    }
    return res;
  };

  const cancelAppointment = (apptId: string) => {
    setC5Appointments(prev =>
      prev.map(a => (a.apptId === apptId ? { ...a, status: 'Cancelled' } : a)),
    );
    appendAuditLog({
      actorId: user?.id || 'system',
      actorName: user?.name || 'User',
      actorRole: user?.role || 'Patient',
      action: 'Appointment Cancelled',
      targetId: apptId,
      details: `Cancelled appointment slot ${apptId}`,
    });
    if (user?.authSource === 'firebase') {
      void cancelAppointmentFirestore(apptId);
    }
  };

  const logMedicineAdherence = (input: {
    patientId: string;
    medicineId: string;
    medicineName: string;
    status: AdherenceStatus;
  }): C5AdherenceLogDoc => {
    const now = new Date().toISOString();
    const entry: C5AdherenceLogDoc = {
      logId: `adh-${Date.now()}`,
      patientId: input.patientId,
      medicineId: input.medicineId,
      medicineName: input.medicineName,
      dueAt: now,
      takenAt: input.status === 'Taken' || input.status === 'Late' ? now : undefined,
      status: input.status,
    };
    setC5AdherenceLogs(prev => [entry, ...prev]);

    let missedAlert: C5AlertDoc | undefined;
    if (input.status === 'Missed') {
      missedAlert = {
        alertId: `calt-${Date.now()}`,
        type: 'Missed dose',
        patientId: input.patientId,
        severity: 'Warning',
        message: `${input.medicineName} logged as Missed by patient.`,
        createdAt: now,
      };
      setC5Alerts(prev => [missedAlert!, ...prev]);
    }

    if (user?.authSource === 'firebase') {
      void logAdherenceFirestore({ entry, missedAlert });
    }
    return entry;
  };

  const requestAmbulance = (input: {
    patientId: string;
    patientName: string;
    lat?: number;
    lng?: number;
  }): C5AmbulanceRequestDoc => {
    const now = new Date().toISOString();
    const req: C5AmbulanceRequestDoc = {
      requestId: `amb-${Date.now()}`,
      patientId: input.patientId,
      patientName: input.patientName,
      lat: input.lat ?? 17.5936,
      lng: input.lng ?? 78.4161,
      status: 'Requested',
      etaMin: 9,
      createdAt: now,
    };
    setC5AmbulanceRequests(prev => [req, ...prev]);

    const alertDoc: C5AlertDoc = {
      alertId: `calt-amb-${Date.now()}`,
      type: 'Emergency',
      patientId: input.patientId,
      severity: 'Critical',
      message: `Ambulance requested by ${input.patientName} (ETA ${req.etaMin} min).`,
      createdAt: now,
    };
    setC5Alerts(prev => [alertDoc, ...prev]);

    if (user?.authSource === 'firebase') {
      void createAmbulanceRequestFirestore(req);
    }
    return req;
  };

  const advanceAmbulanceStatus = (requestId: string) => {
    const order: C5AmbulanceRequestDoc['status'][] = [
      'Requested',
      'Dispatched',
      'En Route',
      'Arrived',
      'Completed',
    ];
    setC5AmbulanceRequests(prev =>
      prev.map(r => {
        if (r.requestId !== requestId) return r;
        const idx = order.indexOf(r.status);
        const nextStatus = order[Math.min(order.length - 1, Math.max(0, idx) + 1)];
        return {
          ...r,
          status: nextStatus,
          etaMin: nextStatus === 'Arrived' || nextStatus === 'Completed' ? 0 : Math.max(2, r.etaMin - 3),
        };
      }),
    );
  };

  const recordC5TriageAndQueue: C5DataContextValue['recordC5TriageAndQueue'] = input => {
    const isAdmin = user?.role === 'Admin';
    const visitId = `vis-${Date.now()}`;
    const triageId = `tri-${Date.now()}`;
    const patientId = `pt-syn-${Date.now().toString().slice(-5)}`;
    const now = new Date().toISOString();

    let auditEntry: C5AuditLogDoc | undefined;
    if (isAdmin) {
      const check = buildAdminClinicalEditAudit({
        actorId: user.id,
        actorName: user.name,
        action: input.overridden ? 'Admin Triage Override' : 'Admin Triage Save',
        targetId: triageId,
        reason: input.adminAuditReason || input.decisionReason,
      });
      if (!check.ok) return { ok: false, error: check.error };
      auditEntry = check.auditEntry;
      setC5AuditLogs(prev => [check.auditEntry, ...prev]);
    } else {
      auditEntry = appendAuditLog({
        actorId: user?.id || 'usr-demo-nurse',
        actorName: user?.name || 'Clinical Nurse',
        actorRole: user?.role || 'Nurse',
        action: input.overridden ? 'Triage Override' : 'Triage Accepted',
        targetId: triageId,
        details: `${input.patientName} -> P${input.finalLevel} (${input.department}): ${input.decisionReason}`,
      });
    }

    const patientDoc: C5PatientDoc = {
      patientId,
      name: `${input.patientName} (Synthetic)`,
      age: input.age,
      sex: input.sex,
      phoneMasked: maskPhone(input.phone || '9876543210'),
      conditions: input.conditions,
      medications: input.medications,
      isSynthetic: true,
    };

    const visitDoc: C5VisitDoc = {
      visitId,
      patientId,
      patientName: patientDoc.name,
      arrivedAt: now,
      status: 'Triaged',
      assignedDoctorId: 'usr-demo-doctor',
      consultationNotes: '',
    };

    const s = input.evaluation.sanitization.sanitizedVitals;
    const vitalsRaw: Record<string, string | number | undefined> = {
      heartRate: input.vitalsRaw.heartRate ?? undefined,
      bloodPressureSys: input.vitalsRaw.bloodPressureSys ?? undefined,
      bloodPressureDia: input.vitalsRaw.bloodPressureDia ?? undefined,
      spO2: input.vitalsRaw.spO2 ?? undefined,
      respiratoryRate: input.vitalsRaw.respiratoryRate ?? undefined,
      temperatureC: input.vitalsRaw.temperatureC ?? undefined,
      gcs: input.vitalsRaw.gcs ?? undefined,
    };

    const ruleIds: string[] = [];
    if (input.evaluation.ruleBasedPriority !== null) {
      ruleIds.push(`RULE-FLOOR-P${input.evaluation.ruleBasedPriority}`);
    }
    if (input.evaluation.sanitization.zeroedVitals.length > 0) ruleIds.push('RULE-SANITIZE-ZERO');
    if (input.evaluation.sanitization.fahrenheitCheck) ruleIds.push('RULE-TEMP-FAHRENHEIT-CHECK');
    if (input.evaluation.abstained) ruleIds.push('RULE-ABSTAIN-SAFETY');
    if (ruleIds.length === 0) ruleIds.push('MODEL-RISK-ONLY');

    const triageDoc: C5TriageDoc = {
      triageId,
      visitId,
      patientId,
      vitalsRaw,
      vitalsClean: {
        heartRate: s.heartRate,
        bloodPressureSys: s.bloodPressureSys,
        bloodPressureDia: s.bloodPressureDia,
        spO2: s.spO2,
        respiratoryRate: s.respiratoryRate,
        temperatureC: s.temperatureC,
        gcs: s.gcs,
      },
      complaintText: input.complaintText,
      tagsLocal: input.evaluation.localSymptomTags,
      tagsGemini: input.evaluation.geminiExtraTags,
      level: input.finalLevel,
      department: input.department,
      redFlags: input.evaluation.redFlags,
      reasons: input.evaluation.plainReasons,
      abstained: input.evaluation.abstained,
      ruleIds,
      modelScore: input.evaluation.riskScore,
      createdBy: user?.id || 'usr-demo-nurse',
      latencyMs: Math.max(1, Math.round(input.latencyMs)),
      createdAt: now,
    };

    const queueDoc: C5QueueDoc = {
      visitId,
      patientId,
      patientName: patientDoc.name,
      token: `${input.department === 'Emergency' ? 'EMG' : 'OPD'}-${Math.floor(210 + Math.random() * 780)}`,
      level: input.finalLevel,
      department: input.department,
      since: now,
      status: 'Waiting Call',
      assignedDoctorId: 'usr-demo-doctor',
    };

    let overrideDoc: C5OverrideDoc | undefined;
    if (input.overridden) {
      overrideDoc = {
        overrideId: `ovr-${Date.now()}`,
        triageId,
        fromLevel: input.evaluation.recommendedPriority,
        toLevel: input.finalLevel,
        reason: input.decisionReason.trim(),
        nurseId: user?.id || 'usr-demo-nurse',
        at: now,
      };
      setC5Overrides(prev => [overrideDoc!, ...prev]);
    }

    setC5Patients(prev => [patientDoc, ...prev]);
    setC5Visits(prev => [visitDoc, ...prev]);
    setC5Triage(prev => [triageDoc, ...prev]);
    setRawQueue(prev => sortQueueByLevelAndWait([...prev, queueDoc]));

    if (user?.authSource === 'firebase') {
      void writeTriageAndQueueFirestore({
        patient: patientDoc,
        visit: visitDoc,
        triage: triageDoc,
        queue: queueDoc,
        override: overrideDoc,
        auditLog: auditEntry,
        isAdminActor: isAdmin,
      });
    }

    return { ok: true, triageId, visitId };
  };

  const runAndAlertMedicineCheck: C5DataContextValue['runAndAlertMedicineCheck'] = input => {
    const result = runMedicineInteractionCheck({
      medicines: input.medicines,
      conditions: input.conditions,
      complaintText: input.complaintText,
    });
    if (input.createAlertOnIssue && result.hasIssues) {
      const now = new Date().toISOString();
      const newAlerts: C5AlertDoc[] = result.findings.map((f, idx) => ({
        alertId: `calt-med-${Date.now()}-${idx}`,
        type: 'Interaction',
        patientId: input.patientId,
        severity: f.severity,
        message: `${input.patientName}: ${f.pair} — ${f.detail}`,
        createdAt: now,
      }));
      setC5Alerts(prev => [...newAlerts, ...prev]);
      appendAuditLog({
        actorId: user?.id || 'usr-demo-nurse',
        actorName: user?.name || 'Clinical Staff',
        actorRole: user?.role || 'Nurse',
        action: 'Medicine Interaction Check',
        targetId: input.patientId,
        details: `Detected ${result.findings.length} medicine check warning(s) for ${input.patientName}`,
      });
    }
    return result;
  };

  const saveVisitConsultationNote: C5DataContextValue['saveVisitConsultationNote'] = input => {
    const isAdmin = user?.role === 'Admin';
    if (isAdmin) {
      const auditCheck = buildAdminClinicalEditAudit({
        actorId: user.id,
        actorName: user.name,
        action: 'Admin Consultation Note Edit',
        targetId: input.visitId,
        reason: input.adminAuditReason || '',
      });
      if (!auditCheck.ok) return { ok: false, error: auditCheck.error };
      setC5AuditLogs(prev => [auditCheck.auditEntry, ...prev]);
    } else {
      appendAuditLog({
        actorId: user?.id || 'usr-demo-doctor',
        actorName: user?.name || 'Doctor',
        actorRole: user?.role || 'Doctor',
        action: 'Consultation Note Saved',
        targetId: input.visitId,
        details: `Updated consultation notes for visit ${input.visitId}`,
      });
    }

    setC5Visits(prev =>
      prev.map(v =>
        v.visitId === input.visitId
          ? {
              ...v,
              consultationNotes: input.notes,
              status: input.status ?? 'In Consultation',
            }
          : v,
      ),
    );
    return { ok: true };
  };

  const createDischargeSummary: C5DataContextValue['createDischargeSummary'] = input => {
    const isAdmin = user?.role === 'Admin';
    if (isAdmin) {
      const auditCheck = buildAdminClinicalEditAudit({
        actorId: user.id,
        actorName: user.name,
        action: 'Admin Discharge Summary Create',
        targetId: input.patientId,
        reason: input.adminAuditReason || '',
      });
      if (!auditCheck.ok) return { ok: false, error: auditCheck.error };
      setC5AuditLogs(prev => [auditCheck.auditEntry, ...prev]);
    }

    const patient = c5Patients.find(p => p.patientId === input.patientId);
    const faithfulness = verifyDischargeSummaryFaithfulness({
      patientConditions: patient?.conditions || [],
      patientBaselineMeds: patient?.medications || [],
      medicines: input.medicines,
      followUp: input.followUp,
      warningSigns: input.warningSigns,
    });

    const summary: C5CarePlanSummaryDoc = {
      summaryId: `cp-${Date.now()}`,
      patientId: input.patientId,
      visitId: input.visitId,
      doctorId: user?.id || 'usr-demo-doctor',
      doctorName: user?.name || 'Dr. Vikram Malhotra',
      medicines: input.medicines,
      followUp: input.followUp,
      warningSigns: input.warningSigns,
      language: input.language,
      verified: faithfulness.verified,
      faithfulnessNotes: faithfulness.faithfulnessNotes,
      createdAt: new Date().toISOString(),
    };

    setC5CarePlans(prev => [summary, ...prev]);
    if (input.visitId) {
      setC5Visits(prev =>
        prev.map(v => (v.visitId === input.visitId ? { ...v, status: 'Discharged' } : v)),
      );
    }

    if (!isAdmin) {
      appendAuditLog({
        actorId: user?.id || 'usr-demo-doctor',
        actorName: user?.name || 'Doctor',
        actorRole: user?.role || 'Doctor',
        action: faithfulness.verified ? 'Discharge Summary Verified' : 'Discharge Summary Drafted',
        targetId: summary.summaryId,
        details: `Created care plan for ${patient?.name || input.patientId}; verified=${faithfulness.verified}`,
      });
    }

    if (user?.authSource === 'firebase') {
      void saveCarePlanFirestore({
        summary,
        isAdminActor: isAdmin,
        auditReason: input.adminAuditReason,
      });
    }

    return { ok: true, summary };
  };

  const updateReadmissionCall: C5DataContextValue['updateReadmissionCall'] = input => {
    setC5Readmissions(prev =>
      prev.map(r =>
        r.readmissionId === input.readmissionId
          ? {
              ...r,
              callStatus: input.callStatus,
              lastCallNote: input.lastCallNote,
              ...(input.followUpApptId ? { followUpApptId: input.followUpApptId } : {}),
            }
          : r,
      ),
    );
    appendAuditLog({
      actorId: user?.id || 'usr-demo-coordinator',
      actorName: user?.name || 'Care Coordinator',
      actorRole: user?.role || 'Care coordinator',
      action: 'Readmission Call Logged',
      targetId: input.readmissionId,
      details: `${input.callStatus}: ${input.lastCallNote}`,
    });
  };

  const upsertHousehold: C5DataContextValue['upsertHousehold'] = input => {
    const ownerId = user?.id || 'usr-demo-asha';
    const docItem: C5HouseholdDoc = {
      householdId: input.householdId || `hh-${Date.now()}`,
      ownerId,
      headName: input.headName.trim(),
      villageOrWard: input.villageOrWard.trim(),
      memberCount: Math.max(1, input.memberCount),
      highRiskFlag: input.highRiskFlag,
      followUpDue: input.followUpDue,
      notes: input.notes.trim(),
      createdAt: new Date().toISOString(),
    };
    setC5Households(prev => {
      const exists = prev.some(h => h.householdId === docItem.householdId);
      if (exists) return prev.map(h => (h.householdId === docItem.householdId ? docItem : h));
      return [docItem, ...prev];
    });
    if (user?.authSource === 'firebase') {
      void saveHouseholdFirestore(docItem);
    }
    return docItem;
  };

  const adminUpdateUser: C5DataContextValue['adminUpdateUser'] = input => {
    setC5Users(prev =>
      prev.map(u =>
        u.uid === input.uid
          ? { ...u, role: input.role, linkedPatientIds: input.linkedPatientIds, active: input.active }
          : u,
      ),
    );
    appendAuditLog({
      actorId: user?.id || 'usr-demo-admin',
      actorName: user?.name || 'Admin',
      actorRole: 'Admin',
      action: 'User Role / Links Updated',
      targetId: input.uid,
      details: `Set role=${input.role}, active=${input.active}, linkedPatientIds=[${input.linkedPatientIds.join(', ')}]`,
    });
    if (user?.authSource === 'firebase') {
      void updateUserRoleAdminFirestore(input.uid, {
        role: input.role,
        linkedPatientIds: input.linkedPatientIds,
        active: input.active,
      });
    }
  };

  const adminSaveDoctorPlaceholder: C5DataContextValue['adminSaveDoctorPlaceholder'] = doctor => {
    setC5Doctors(prev => {
      const exists = prev.some(d => d.doctorId === doctor.doctorId);
      if (exists) return prev.map(d => (d.doctorId === doctor.doctorId ? doctor : d));
      return [doctor, ...prev];
    });
    appendAuditLog({
      actorId: user?.id || 'usr-demo-admin',
      actorName: user?.name || 'Admin',
      actorRole: 'Admin',
      action: doctor.isPlaceholder ? 'Placeholder Doctor Saved' : 'Doctor Roster Updated',
      targetId: doctor.doctorId,
      details: `${doctor.name} (${doctor.department}) isPlaceholder=${doctor.isPlaceholder}`,
    });
    if (user?.authSource === 'firebase') {
      void upsertDoctorFirestore(doctor);
    }
  };

  const acknowledgeC5Alert = (alertId: string) => {
    setC5Alerts(prev =>
      prev.map(a =>
        a.alertId === alertId ? { ...a, acknowledgedBy: user?.name || user?.id || 'Staff' } : a,
      ),
    );
  };

  return (
    <C5DataContext.Provider
      value={{
        c5Users,
        c5Doctors,
        c5Patients,
        c5Visits,
        c5Triage,
        c5Overrides,
        c5Queue,
        c5Appointments,
        c5CarePlans,
        c5AdherenceLogs,
        c5Alerts,
        c5AmbulanceRequests,
        c5AuditLogs,
        c5Households,
        c5Readmissions,
        c5SelfChecks,
        modelMonitorMetrics,
        submitSelfCheck,
        bookAppointment,
        cancelAppointment,
        logMedicineAdherence,
        requestAmbulance,
        advanceAmbulanceStatus,
        recordC5TriageAndQueue,
        runAndAlertMedicineCheck,
        saveVisitConsultationNote,
        createDischargeSummary,
        updateReadmissionCall,
        upsertHousehold,
        adminUpdateUser,
        adminSaveDoctorPlaceholder,
        acknowledgeC5Alert,
      }}
    >
      {children}
    </C5DataContext.Provider>
  );
};

export const useC5Data = (): C5DataContextValue => {
  const ctx = useContext(C5DataContext);
  if (!ctx) {
    throw new Error('useC5Data must be used within a C5DataProvider');
  }
  return ctx;
};
