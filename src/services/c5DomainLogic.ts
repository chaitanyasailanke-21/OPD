import type {
  AcuityPriority,
  C4Role,
  SupportedLanguage,
  UserRole,
} from '../types';

export interface C5UserDoc {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  linkedPatientIds: string[];
  language: SupportedLanguage;
  active: boolean;
  createdAt: string;
}

export interface C5PatientDoc {
  patientId: string;
  name: string;
  age: number;
  sex: 'Female' | 'Male' | 'Other';
  phoneMasked: string;
  conditions: string[];
  medications: string[];
  isSynthetic: boolean;
}

export interface C5VisitDoc {
  visitId: string;
  patientId: string;
  patientName: string;
  arrivedAt: string;
  status:
    | 'Waiting Triage'
    | 'Triaged'
    | 'In Consultation'
    | 'Awaiting Lab'
    | 'Awaiting Bed'
    | 'Admitted'
    | 'Discharged';
  assignedDoctorId: string;
  consultationNotes: string;
}

export interface C5TriageDoc {
  triageId: string;
  visitId: string;
  patientId: string;
  vitalsRaw: Record<string, string | number | undefined>;
  vitalsClean: Record<string, number | undefined>;
  complaintText: string;
  tagsLocal: string[];
  tagsGemini: string[];
  level: AcuityPriority;
  department: string;
  redFlags: string[];
  reasons: string[];
  abstained: boolean;
  ruleIds: string[];
  modelScore: number;
  createdBy: string;
  latencyMs: number;
  createdAt: string;
}

export interface C5OverrideDoc {
  overrideId: string;
  triageId: string;
  fromLevel: AcuityPriority;
  toLevel: AcuityPriority;
  reason: string;
  nurseId: string;
  at: string;
}

export interface C5QueueDoc {
  visitId: string;
  patientId: string;
  patientName: string;
  token: string;
  level: AcuityPriority;
  department: string;
  since: string; // ISO timestamp for wait ordering
  status:
    | 'Waiting Call'
    | 'In Consultation'
    | 'Under Investigation'
    | 'Awaiting Bed'
    | 'Completed'
    | 'Cancelled';
  assignedDoctorId: string;
}

export interface C5AppointmentDoc {
  apptId: string; // deterministic: `${doctorId}_${slotDate}_${slotKey}`
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  slotDate: string; // YYYY-MM-DD
  slotKey: string; // HHMM e.g. '0930'
  slotStart: string; // ISO datetime
  status: 'Booked' | 'Checked In' | 'Completed' | 'Cancelled';
  bookedByUid: string;
  notes?: string;
}

export interface C5DoctorDoc {
  doctorId: string;
  name: string;
  department: string;
  lat: number;
  lng: number;
  schedule: string[];
  isPlaceholder: boolean;
}

export interface C5StructuredMedicine {
  medicineId: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface C5CarePlanSummaryDoc {
  summaryId: string;
  patientId: string;
  visitId?: string;
  doctorId?: string;
  doctorName?: string;
  medicines: C5StructuredMedicine[];
  followUp: string[];
  warningSigns: string[];
  language: SupportedLanguage;
  verified: boolean;
  faithfulnessNotes: string[];
  createdAt: string;
}

export type AdherenceStatus = 'Taken' | 'Missed' | 'Late' | 'Skipped';

export interface C5AdherenceLogDoc {
  logId: string;
  patientId: string;
  medicineId: string;
  medicineName: string;
  dueAt: string;
  takenAt?: string;
  status: AdherenceStatus;
}

export type C5AlertType = 'Missed dose' | 'Emergency' | 'Interaction';

export interface C5AlertDoc {
  alertId: string;
  type: C5AlertType;
  patientId: string;
  severity: 'Critical' | 'Warning' | 'Info';
  message: string;
  createdAt: string;
  acknowledgedBy?: string;
}

export interface C5AmbulanceRequestDoc {
  requestId: string;
  patientId: string;
  patientName?: string;
  lat: number;
  lng: number;
  status: 'Requested' | 'Dispatched' | 'En Route' | 'Arrived' | 'Completed' | 'Cancelled';
  etaMin: number;
  createdAt: string;
}

export interface C5AuditLogDoc {
  auditId: string;
  actorId: string;
  actorName?: string;
  actorRole?: UserRole;
  action: string;
  targetId: string;
  at: string;
  ip: string;
  details?: string;
}

export interface C5HouseholdDoc {
  householdId: string;
  ownerId: string;
  headName: string;
  villageOrWard: string;
  memberCount: number;
  highRiskFlag: boolean;
  followUpDue: string;
  notes: string;
  createdAt: string;
}

export interface C5ReadmissionDoc {
  readmissionId: string;
  patientId: string;
  patientName: string;
  dischargeDate: string;
  riskBand: 'High' | 'Moderate' | 'Low';
  callStatus: 'Pending Call' | 'Reached' | 'No Answer' | 'Follow-Up Booked';
  lastCallNote: string;
  followUpApptId?: string;
  redactedClinicalSummary: string;
}

export interface C5SelfCheckDoc {
  checkId: string;
  patientId: string;
  complaintText: string;
  suggestedDepartment: string;
  urgencyHint: string;
  abstained: boolean;
  guidance: string[];
  createdAt: string;
}

export type RoleCapability =
  | 'self_check'
  | 'book_appointment'
  | 'view_own_care_plan'
  | 'log_own_medicines'
  | 'view_other_patients'
  | 'view_queue'
  | 'view_staff_pages'
  | 'view_linked_adherence_alerts'
  | 'edit_clinical_records'
  | 'run_triage'
  | 'manage_queue'
  | 'override_triage_with_reason'
  | 'run_medicine_check'
  | 'edit_users_or_rules'
  | 'view_assigned_queue'
  | 'write_consultation_notes'
  | 'create_discharge_summary'
  | 'view_readmission_list'
  | 'log_coordinator_calls'
  | 'book_followup'
  | 'view_triage_internals'
  | 'use_asha_companion'
  | 'manage_own_household_register'
  | 'view_hospital_records'
  | 'manage_users'
  | 'view_audit_log'
  | 'view_model_monitor'
  | 'edit_clinical_without_audit';

export const C4_CAPABILITY_MATRIX: Record<
  C4Role,
  {
    canDo: readonly RoleCapability[];
    cannotDo: readonly RoleCapability[];
    canLabel: string;
    cannotLabel: string;
  }
> = {
  Patient: {
    canDo: ['self_check', 'book_appointment', 'view_own_care_plan', 'log_own_medicines'],
    cannotDo: ['view_other_patients', 'view_queue', 'view_staff_pages', 'edit_users_or_rules'],
    canLabel: 'Self check, book appointments, view own care plan, log own medicines',
    cannotLabel: 'See any other patient, see queue, see staff pages',
  },
  Caregiver: {
    canDo: ['view_linked_adherence_alerts'],
    cannotDo: ['edit_clinical_records', 'view_other_patients', 'view_staff_pages', 'edit_users_or_rules'],
    canLabel: 'View linked patient’s adherence and alerts',
    cannotLabel: 'Edit clinical records',
  },
  Nurse: {
    canDo: [
      'run_triage',
      'manage_queue',
      'override_triage_with_reason',
      'run_medicine_check',
      'view_queue',
      'view_staff_pages',
      'edit_clinical_records',
      'view_triage_internals',
    ],
    cannotDo: ['edit_users_or_rules', 'manage_users', 'view_model_monitor'],
    canLabel: 'Run triage, manage queue, override with reason, run medicine check',
    cannotLabel: 'Edit users or rules',
  },
  Doctor: {
    canDo: [
      'view_assigned_queue',
      'write_consultation_notes',
      'create_discharge_summary',
      'view_queue',
      'view_staff_pages',
      'edit_clinical_records',
      'view_triage_internals',
    ],
    cannotDo: ['edit_users_or_rules', 'manage_users', 'view_model_monitor'],
    canLabel: 'See assigned queue, write consultation notes, create discharge summary',
    cannotLabel: 'Edit users or rules',
  },
  'Care coordinator': {
    canDo: ['view_readmission_list', 'log_coordinator_calls', 'book_followup', 'view_staff_pages'],
    cannotDo: ['view_triage_internals', 'edit_users_or_rules', 'run_triage'],
    canLabel: 'See readmission list, log calls, book follow-ups',
    cannotLabel: 'See triage internals beyond need',
  },
  'Health worker (ASHA/ANM)': {
    canDo: ['use_asha_companion', 'manage_own_household_register'],
    cannotDo: ['view_hospital_records', 'view_other_patients', 'view_queue', 'view_staff_pages'],
    canLabel: 'Use companion, see own household register',
    cannotLabel: 'See hospital records',
  },
  Admin: {
    canDo: [
      'manage_users',
      'edit_users_or_rules',
      'view_audit_log',
      'view_model_monitor',
      'view_staff_pages',
      'view_queue',
      'view_triage_internals',
    ],
    cannotDo: ['edit_clinical_without_audit'],
    canLabel: 'Manage users, view audit log, view model monitor',
    cannotLabel: 'Edit a clinical record without an audit entry',
  },
};

export function hasRoleCapability(role: UserRole | undefined | null, cap: RoleCapability): boolean {
  if (!role) return false;
  if (role in C4_CAPABILITY_MATRIX) {
    const entry = C4_CAPABILITY_MATRIX[role as C4Role];
    if (entry.cannotDo.includes(cap)) return false;
    return entry.canDo.includes(cap);
  }
  // Legacy operational hospital roles
  if (role === 'Emergency Desk') {
    return ['view_queue', 'view_staff_pages', 'manage_queue'].includes(cap);
  }
  if (role === 'Bed Manager' || role === 'Lab Technician') {
    return ['view_queue', 'view_staff_pages'].includes(cap);
  }
  return false;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length <= 4) return 'XXXX';
  return `XXXXXX${digits.slice(-4)}`;
}

export function sanitizeIdSegment(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'id';
}

/**
 * Deterministic appointment document ID (`doctorId_date_slot`) prevents double-booking.
 */
export function buildAppointmentDocId(doctorId: string, slotDate: string, slotKey: string): string {
  return `${sanitizeIdSegment(doctorId)}_${sanitizeIdSegment(slotDate)}_${sanitizeIdSegment(slotKey)}`;
}

export function bookAppointmentSlot(
  existingAppointments: readonly C5AppointmentDoc[],
  input: Omit<C5AppointmentDoc, 'apptId' | 'status'>,
): { ok: true; appointment: C5AppointmentDoc } | { ok: false; error: string } {
  const apptId = buildAppointmentDocId(input.doctorId, input.slotDate, input.slotKey);
  const conflict = existingAppointments.find(
    a => a.apptId === apptId && a.status !== 'Cancelled',
  );
  if (conflict) {
    return {
      ok: false,
      error: `Double-booking prevented: ${input.doctorName} already has a ${conflict.status.toLowerCase()} appointment for ${input.slotDate} (${input.slotKey}).`,
    };
  }
  return {
    ok: true,
    appointment: {
      ...input,
      apptId,
      status: 'Booked',
    },
  };
}

/**
 * C5 Queue ordering invariant: Sorted by level (P1 -> P5), then waiting time (`since` oldest first).
 */
export function sortQueueByLevelAndWait<T extends { level: number; since: string }>(
  entries: readonly T[],
): T[] {
  return [...entries].sort((a, b) => {
    if (a.level !== b.level) return a.level - b.level;
    const tA = Date.parse(a.since);
    const tB = Date.parse(b.since);
    if (Number.isFinite(tA) && Number.isFinite(tB) && tA !== tB) {
      return tA - tB;
    }
    return a.since.localeCompare(b.since);
  });
}

export interface MedicineInteractionFinding {
  severity: 'Critical' | 'Warning';
  pair: string;
  detail: string;
}

/**
 * Nurse Medicine Check: detects high-risk interactions against current medicines, conditions, and complaint.
 */
export function runMedicineInteractionCheck(params: {
  medicines: readonly string[];
  conditions: readonly string[];
  complaintText?: string;
}): {
  hasIssues: boolean;
  findings: MedicineInteractionFinding[];
} {
  const medsLower = params.medicines.map(m => m.trim().toLowerCase()).filter(Boolean);
  const condsLower = params.conditions.map(c => c.trim().toLowerCase()).filter(Boolean);
  const complaint = (params.complaintText || '').toLowerCase();
  const findings: MedicineInteractionFinding[] = [];

  const hasMed = (term: string) => medsLower.some(m => m.includes(term));
  const hasCond = (term: string) => condsLower.some(c => c.includes(term));

  if ((hasMed('warfarin') || hasMed('apixaban')) && (hasMed('aspirin') || hasMed('ibuprofen') || hasMed('clopidogrel'))) {
    findings.push({
      severity: 'Critical',
      pair: 'Anticoagulant + Antiplatelet/NSAID',
      detail: 'Concurrent anticoagulant (Warfarin/Apixaban) and antiplatelet/NSAID significantly elevates GI and intracranial bleeding risk.',
    });
  }

  if ((hasMed('warfarin') || hasMed('apixaban') || hasMed('aspirin')) && /bleed|melena|tarry|blood/i.test(complaint)) {
    findings.push({
      severity: 'Critical',
      pair: 'Antithrombotic + Active Bleeding Complaint',
      detail: 'Patient on blood thinner reports bleeding symptoms — immediate physician review and coagulation panel recommended.',
    });
  }

  if (hasMed('metoprolol') && hasCond('asthma')) {
    findings.push({
      severity: 'Warning',
      pair: 'Beta-blocker + Asthma/COPD',
      detail: 'Beta-blockers can exacerbate bronchospasm in reactive airway disease; verify respiratory status.',
    });
  }

  if (hasMed('metformin') && hasCond('chronic kidney disease')) {
    findings.push({
      severity: 'Warning',
      pair: 'Metformin + Chronic Kidney Disease',
      detail: 'Check renal function (eGFR/creatinine) before continuing Metformin to avoid lactic acidosis risk.',
    });
  }

  if (hasMed('insulin') && /dizz|sweat|confus|shaky|faint/i.test(complaint)) {
    findings.push({
      severity: 'Warning',
      pair: 'Insulin + Hypoglycemia-like Symptoms',
      detail: 'Dizziness or altered sensorium while taking insulin requires immediate capillary blood glucose check.',
    });
  }

  return {
    hasIssues: findings.length > 0,
    findings,
  };
}

/**
 * Faithfulness check for Doctor discharge summaries & patient care plans.
 * Sets `verified: true` only when structured fields pass completeness and clinical grounding checks.
 */
export function verifyDischargeSummaryFaithfulness(params: {
  patientConditions: readonly string[];
  patientBaselineMeds: readonly string[];
  medicines: readonly C5StructuredMedicine[];
  followUp: readonly string[];
  warningSigns: readonly string[];
}): {
  verified: boolean;
  faithfulnessNotes: string[];
} {
  const notes: string[] = [];
  const { patientConditions, patientBaselineMeds, medicines, followUp, warningSigns } = params;

  if (medicines.length === 0 && patientBaselineMeds.length > 0) {
    notes.push(
      `Missing structured medicines: patient chart lists ${patientBaselineMeds.join(', ')}; reconcile or document stop reason.`,
    );
  }

  for (const med of medicines) {
    if (!med.name.trim() || !med.dosage.trim() || !med.frequency.trim()) {
      notes.push(`Incomplete medicine instruction for "${med.name || 'Unnamed medicine'}" (requires name, dosage, and frequency).`);
    }
  }

  if (followUp.filter(f => f.trim().length >= 3).length === 0) {
    notes.push('Missing structured follow-up instruction (date/clinic/trigger).');
  }

  if (warningSigns.filter(w => w.trim().length >= 3).length === 0) {
    notes.push('Missing red-flag warning signs explaining when the patient must return urgently.');
  }

  const medNames = medicines.map(m => m.name);
  const interactions = runMedicineInteractionCheck({
    medicines: medNames,
    conditions: patientConditions,
  });
  for (const finding of interactions.findings) {
    if (finding.severity === 'Critical') {
      notes.push(`Unresolved interaction check: ${finding.pair} — ${finding.detail}`);
    }
  }

  if (notes.length === 0) {
    return {
      verified: true,
      faithfulnessNotes: ['Faithfulness check passed: structured medicines, follow-up, warning signs, and safety reconciliation verified.'],
    };
  }

  return {
    verified: false,
    faithfulnessNotes: notes,
  };
}

/**
 * Care coordinator redaction: removes raw vitals, ruleIds, modelScore, and latency internals.
 */
export function redactTriageInternalsForCoordinator(triage: C5TriageDoc): {
  visitId: string;
  level: AcuityPriority;
  department: string;
  abstained: boolean;
  summaryText: string;
} {
  return {
    visitId: triage.visitId,
    level: triage.level,
    department: triage.department,
    abstained: triage.abstained,
    summaryText: `Priority P${triage.level} routed to ${triage.department} (triage internals restricted)`,
  };
}

export interface ModelMonitorMetrics {
  totalRuns: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  abstentionCount: number;
  abstentionRatePct: number;
  overrideCount: number;
  overrideRatePct: number;
  geminiAugmentedRuns: number;
  topRuleCounts: { ruleId: string; count: number }[];
}

export function computeModelMonitorMetrics(
  triageDocs: readonly C5TriageDoc[],
  overrideDocs: readonly C5OverrideDoc[],
): ModelMonitorMetrics {
  const totalRuns = triageDocs.length;
  if (totalRuns === 0) {
    return {
      totalRuns: 0,
      avgLatencyMs: 0,
      p95LatencyMs: 0,
      abstentionCount: 0,
      abstentionRatePct: 0,
      overrideCount: overrideDocs.length,
      overrideRatePct: 0,
      geminiAugmentedRuns: 0,
      topRuleCounts: [],
    };
  }

  const latencies = triageDocs.map(t => t.latencyMs).sort((a, b) => a - b);
  const sumLatency = latencies.reduce((acc, v) => acc + v, 0);
  const p95Index = Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95));

  const abstentionCount = triageDocs.filter(t => t.abstained).length;
  const geminiAugmentedRuns = triageDocs.filter(t => t.tagsGemini.length > 0).length;

  const ruleMap = new Map<string, number>();
  for (const t of triageDocs) {
    for (const r of t.ruleIds) {
      ruleMap.set(r, (ruleMap.get(r) || 0) + 1);
    }
  }
  const topRuleCounts = Array.from(ruleMap.entries())
    .map(([ruleId, count]) => ({ ruleId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    totalRuns,
    avgLatencyMs: Math.round(sumLatency / totalRuns),
    p95LatencyMs: Math.round(latencies[p95Index]),
    abstentionCount,
    abstentionRatePct: Math.round((abstentionCount / totalRuns) * 100),
    overrideCount: overrideDocs.length,
    overrideRatePct: Math.round((overrideDocs.length / totalRuns) * 100),
    geminiAugmentedRuns,
    topRuleCounts,
  };
}

/**
 * Enforces Admin C4 invariant: Admin cannot edit a clinical record without an audit entry.
 */
export function buildAdminClinicalEditAudit(params: {
  actorId: string;
  actorName: string;
  action: string;
  targetId: string;
  reason: string;
}): { ok: true; auditEntry: C5AuditLogDoc } | { ok: false; error: string } {
  const trimmed = params.reason.trim();
  if (trimmed.length < 3) {
    return {
      ok: false,
      error: 'Admin clinical record edits require a non-empty audit justification (min 3 characters).',
    };
  }
  return {
    ok: true,
    auditEntry: {
      auditId: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: 'Admin',
      action: params.action,
      targetId: params.targetId,
      at: new Date().toISOString(),
      ip: '127.0.0.1',
      details: trimmed,
    },
  };
}
