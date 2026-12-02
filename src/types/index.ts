export type C4Role =
  | 'Patient'
  | 'Caregiver'
  | 'Nurse'
  | 'Doctor'
  | 'Care coordinator'
  | 'Health worker (ASHA/ANM)'
  | 'Admin';

export type UserRole =
  | C4Role
  | 'Emergency Desk'
  | 'Lab Technician'
  | 'Bed Manager';

export type SupportedLanguage = 'en' | 'hi' | 'te';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  linkedPatientIds?: string[];
  language?: SupportedLanguage;
  authSource?: 'preview' | 'firebase';
}

export interface DemoAccount {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export type CareLevel = 'ICU' | 'HDU' | 'General Medical' | 'Surgical' | 'Step-Down' | 'Pediatric' | 'Isolation';

export type BedStatus = 'Available' | 'Occupied' | 'Cleaning' | 'Reserved' | 'Unknown/Stale';

export type EquipmentType = 
  | 'Ventilator' 
  | 'Telemetry Monitor' 
  | 'Dialysis Machine' 
  | 'BiPAP / CPAP' 
  | 'Infusion Pumps' 
  | 'Negative Pressure' 
  | 'Defibrillator'
  | 'Oxygen Concentrator';

export type AcuityPriority = 1 | 2 | 3 | 4 | 5; 
// 1 = Immediate / Resuscitation (Red)
// 2 = Emergency (Orange)
// 3 = Urgent (Yellow)
// 4 = Semi-Urgent (Green)
// 5 = Non-Urgent (Blue)

export interface VitalSigns {
  heartRate: number; // bpm
  bloodPressureSys: number; // mmHg
  bloodPressureDia: number; // mmHg
  spO2: number; // %
  respiratoryRate: number; // breaths/min
  temperatureC: number; // Celsius
  gcs?: number; // Glasgow Coma Scale (3-15)
}

export interface PatientJourneyEvent {
  id: string;
  timestamp: string;
  stage: 'Arrival' | 'Triage' | 'Doctor Consultation' | 'Lab Order' | 'Lab Results' | 'Bed Assigned' | 'Admitted' | 'Discharge Ready';
  location: string;
  performer: string;
  notes: string;
  completed: boolean;
}

export interface Patient {
  id: string;
  mrn: string; // Medical Record Number e.g. MRN-2026-881
  name: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  department: 'Emergency' | 'Outpatient' | 'Cardiology' | 'Internal Medicine' | 'Pediatrics' | 'Trauma';
  arrivalTime: string;
  chiefComplaint: string;
  vitals: VitalSigns;
  acuityPriority: AcuityPriority;
  status: 'Waiting Triage' | 'Triaged' | 'In Consultation' | 'Awaiting Lab' | 'Awaiting Bed' | 'Admitted' | 'Transferred' | 'Discharged';
  assignedBedId?: string;
  attendingStaff?: string;
  triageNotes?: string;
  knownConditions?: string[];
  currentMedicines?: string[];
  triageDecisionReason?: string;
  triageSnapshot?: {
    suggestedDepartment: Patient['department'];
    redFlags: string[];
    plainReasons: string[];
    warnings: string[];
    matchedSymptomTags: string[];
    geminiExtraTags: string[];
    abstained: boolean;
    abstentionHeadline?: string | null;
  };
  clinicianReviewStatus: 'Pending Review' | 'Clinician Confirmed' | 'Clinician Overridden' | 'Needs Clinician Review';
  clinicianOverrideReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  journey: PatientJourneyEvent[];
  diagnosticPredictions?: DiagnosticPrediction[]; // AI-generated disease predictions
  abhaId?: string; // Ayushman Bharat Health Account ID (e.g. 91-4432-8812-9011)
}

export interface Bed {
  id: string;
  code: string; // e.g. "ICU-04", "MED-A-12"
  ward: string; // "Emergency Bay", "ICU", "Ward A (Medical)", "Ward B (Surgical)", "Step-Down Unit", "Isolation Ward"
  careLevel: CareLevel;
  specialty: string; // "Cardiology", "Trauma", "General", "Pulmonology", "Infectious"
  equipment: EquipmentType[];
  status: BedStatus;
  lastUpdated: string; // ISO string
  assignedPatientId?: string;
  assignedPatientName?: string;
  cleaningProgressMinutes?: number;
  staleFeedAlert?: boolean;
}

export interface PartnerHospital {
  id: string;
  name: string;
  shortCode: string;
  location: string;
  distanceKm: number; // clearly synthetic
  estimatedTravelMins: number; // clearly synthetic
  dataFreshnessMins: number;
  totalBeds: number;
  availableBeds: number;
  icuTotal: number;
  icuAvailable: number;
  specialties: string[];
  capabilities: EquipmentType[];
  acceptingTransfers: boolean;
  contactEmergency: string;
}

export type QueueType = 'OPD' | 'IPD Admission' | 'Diagnostic Lab';

export type QueueStage = 'Waiting Call' | 'In Consultation' | 'Under Investigation' | 'Awaiting Bed' | 'Completed' | 'Cancelled';

export interface QueueItem {
  id: string;
  token: string; // e.g. "OPD-104", "LAB-029", "ADM-012"
  queueType: QueueType;
  patientId: string;
  patientName: string;
  priority: AcuityPriority;
  arrivalTime: string;
  stage: QueueStage;
  estimatedWaitMins: number;
  assignedDoctorOrStation: string;
  status: 'Active' | 'Delayed' | 'Fast-Track' | 'Called' | 'Completed' | 'Cancelled';
}

export type SpecimenType = 'CBC (Hematology)' | 'Troponin-I (Cardiac)' | 'Arterial Blood Gas (ABG)' | 'Renal & Electrolyte Panel' | 'Blood Culture';

export type LabStage = 'Sample Collection' | 'Processing' | 'Reporting';

export interface LabSample {
  id: string;
  sampleCode: string;
  patientId: string;
  patientName: string;
  testName: SpecimenType;
  orderedAt: string;
  collectedAt?: string;
  stage: LabStage;
  priority: 'Routine' | 'Urgent' | 'Stat / Emergency';
  elapsedMins: number;
  targetMins: number;
  isBottleneck: boolean;
  technicianNotes?: string;
}

export type TransferStatus = 'Draft' | 'Pending Review' | 'Accepted' | 'Declined' | 'In-Transit' | 'Completed' | 'Cancelled';

export type TransportMode = 'Advanced Life Support (ALS)' | 'Basic Life Support (BLS)' | 'Critical Care Transport (CCT)' | 'Standard Medical Van';

export interface TransferRequest {
  id: string;
  referenceNo: string; // e.g. "TRF-2026-081"
  patientId: string;
  patientName: string;
  age: number;
  originWard: string;
  targetHospitalId: string;
  targetHospitalName: string;
  requiredCareLevel: CareLevel;
  requiredEquipment: EquipmentType[];
  clinicalIndication: string;
  urgency: 'Immediate' | 'Urgent' | 'Planned within 24h';
  transportMode: TransportMode;
  status: TransferStatus;
  createdAt: string;
  updatedAt: string;
  authorizedBy?: string;
  declinedReason?: string;
}

export type AlertSeverity = 'Critical' | 'Warning' | 'Info';

export type AlertCategory = 'Capacity' | 'Wait Time' | 'Stale Feed' | 'Lab Bottleneck' | 'Transfer Delay' | 'Clinical Triage';

export interface HospitalAlert {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  category: AlertCategory;
  timestamp: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  resolved: boolean;
  assignedRole?: UserRole;
  targetLink?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actionType: 'Triage Recommendation' | 'Triage Accepted' | 'Triage Overridden' | 'Clinician Confirmation' | 'Clinician Override' | 'Bed Status Change' | 'Transfer Request' | 'Transfer Approval' | 'Queue Stage Change' | 'Alert Acknowledged' | 'Alert Assigned';
  actorName: string;
  actorRole: UserRole;
  details: string;
  patientId?: string;
  referenceId?: string;
}

export interface HourlyInflow {
  hour: string;
  arrivals: number;
  admissions: number;
  discharges: number;
}

export interface ForecastPoint {
  timeHorizon: string; // "+12h", "+24h", "+48h", "+72h"
  predictedArrivals: number;
  occupancyEstimatePct: number;
  lowerConfidencePct: number;
  upperConfidencePct: number;
  icuPressureRisk: 'Low' | 'Moderate' | 'High' | 'Severe';
}

// ============================================================================
// Diagnostic Assistant Types
// ============================================================================

/**
 * Single disease prediction with confidence score
 */
export interface DiagnosticPrediction {
  disease_cui: string; // UMLS CUI code (e.g., "C0001234")
  disease_name: string; // Human-readable disease name
  confidence_score: number; // Confidence percentage (0-100)
}

/**
 * Request payload for prediction API
 */
export interface PredictionRequestPayload {
  symptom_cuis: string[]; // List of symptom CUI codes
  patient_id?: string; // Optional patient ID for storing predictions
}

/**
 * Response payload from prediction API
 */
export interface PredictionResponsePayload {
  predictions: DiagnosticPrediction[];
  prediction_time_ms: number; // Time taken to generate predictions
  success: boolean;
  message?: string;
}

/**
 * Confidence level for styling predictions
 */
export type ConfidenceLevel = 'high' | 'medium' | 'low';

/**
 * Get confidence level category from score
 */
export function getConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 50) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}
