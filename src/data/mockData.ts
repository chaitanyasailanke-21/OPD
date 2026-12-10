/**
 * mockData.ts — data constants for HospitalContext initial state.
 * All demo entries removed. Views start empty and populate from live API / Firestore.
 */
import type {
  Bed, ForecastPoint, HospitalAlert, HourlyInflow, LabSample,
  PartnerHospital, Patient, QueueItem, TransferRequest, AuditLogEntry,
} from '../types';

export const HOSPITAL_METRICS_BASELINE = {
  name: 'Government Hospital',
  campus: 'Main Medical Campus',
  level: 'Level 1 Trauma Centre',
  totalLicensedBeds: 0,
  staffedBeds: 0,
  activeInpatients: 0,
  baselineOccupancyPct: 0,
  icuCapacityTotal: 0,
  icuBedsAvailable: 0,
  waitingPatientsTotal: 0,
  arrivalsToday: 0,
  dischargesToday: 0,
  activeAlertsCount: 0,
  labPendingCount: 0,
  lastSyncTimestamp: new Date().toISOString(),
};

export const INITIAL_BEDS:              Bed[]             = [];
export const INITIAL_PATIENTS:          Patient[]         = [];
export const INITIAL_QUEUES:            QueueItem[]       = [];
export const INITIAL_LAB_SAMPLES:       LabSample[]       = [];
export const INITIAL_TRANSFERS:         TransferRequest[] = [];
export const INITIAL_ALERTS:            HospitalAlert[]   = [];
export const INITIAL_PARTNER_HOSPITALS: PartnerHospital[] = [];
export const INITIAL_AUDIT_LOG:         AuditLogEntry[]   = [];

export const HOURLY_INFLOW_DATA:        HourlyInflow[]    = [];
export const FORECAST_DATA:             ForecastPoint[]   = [];