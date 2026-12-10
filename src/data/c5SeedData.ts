/**
 * c5SeedData.ts — initial state for C5DataContext.
 * All demo entries removed. Data comes from Firestore in production.
 */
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
  C5TriageDoc,
  C5UserDoc,
  C5VisitDoc,
} from '../services/c5DomainLogic';

export const SEED_USERS:             C5UserDoc[]               = [];
export const SEED_DOCTORS:           C5DoctorDoc[]             = [];
export const SEED_PATIENTS:          C5PatientDoc[]            = [];
export const SEED_VISITS:            C5VisitDoc[]              = [];
export const SEED_TRIAGE:            C5TriageDoc[]             = [];
export const SEED_OVERRIDES:         C5OverrideDoc[]           = [];
export const SEED_QUEUE:             C5QueueDoc[]              = [];
export const SEED_APPOINTMENTS:      C5AppointmentDoc[]        = [];
export const SEED_CARE_PLANS:        C5CarePlanSummaryDoc[]    = [];
export const SEED_ADHERENCE_LOGS:    C5AdherenceLogDoc[]       = [];
export const SEED_C5_ALERTS:         C5AlertDoc[]              = [];
export const SEED_AMBULANCE_REQUESTS:C5AmbulanceRequestDoc[]   = [];
export const SEED_C5_AUDIT_LOGS:     C5AuditLogDoc[]           = [];
export const SEED_HOUSEHOLDS:        C5HouseholdDoc[]          = [];
export const SEED_READMISSIONS:      C5ReadmissionDoc[]        = [];