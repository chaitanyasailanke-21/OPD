import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  AcuityPriority, 
  AuditLogEntry, 
  Bed, 
  BedStatus, 
  CareLevel, 
  EquipmentType, 
  HospitalAlert, 
  LabSample, 
  LabStage, 
  PartnerHospital, 
  Patient, 
  QueueItem, 
  QueueStage, 
  QueueType, 
  TransferRequest, 
  TransferStatus, 
  TransportMode, 
  UserRole, 
  VitalSigns 
} from '../types';
import { 
  HOSPITAL_METRICS_BASELINE, 
  INITIAL_ALERTS, 
  INITIAL_AUDIT_LOG, 
  INITIAL_BEDS, 
  INITIAL_LAB_SAMPLES, 
  INITIAL_PARTNER_HOSPITALS, 
  INITIAL_PATIENTS, 
  INITIAL_QUEUES, 
  INITIAL_TRANSFERS 
} from '../data/mockData';
import type { TriageRawResult } from '../triage/intake';
import { useAuth } from './AuthContext';
import { requireSupabase, supabase } from '../lib/supabase';

interface HospitalContextType {
  activeRole: UserRole;
  selectedHospitalName: string;
  setSelectedHospitalName: (name: string) => void;
  isLiveFeedOnline: boolean;
  setIsLiveFeedOnline: (online: boolean) => void;
  globalSearch: string;
  setGlobalSearch: (term: string) => void;
  
  // Entities
  beds: Bed[];
  patients: Patient[];
  queues: QueueItem[];
  labSamples: LabSample[];
  transfers: TransferRequest[];
  alerts: HospitalAlert[];
  partnerHospitals: PartnerHospital[];
  auditLogs: AuditLogEntry[];
  
  // Selected Patient Drawer
  selectedPatientId: string | null;
  setSelectedPatientId: (id: string | null) => void;
  selectedPatient: Patient | null;

  // Actions
  updateBedStatus: (bedId: string, status: BedStatus) => void;
  reserveBed: (bedId: string, patientName: string) => void;
  reviewTriage: (patientId: string, decision: 'confirm' | 'override', overridePriority?: AcuityPriority, reason?: string) => void;
  submitNewTriageCase: (data: {
    name: string;
    age: number;
    ageMonths?: number | null;
    gender: 'Female' | 'Male' | 'Other';
    pregnant?: 'yes' | 'no' | 'unknown';
    arrivalMode?: 'walk_in' | 'family' | 'ambulance' | 'bike' | 'car' | 'auto' | 'cab' | 'private_vehicle' | 'taxi' | 'walking';
    arrivalTimestamp?: string;
    visitCode?: string;
    department: string;
    chiefComplaint: string;
    vitals: VitalSigns;
    knownConditions?: string[];
    currentMedicines?: string[];
    triageResult: TriageRawResult;
    decision?: 'confirm' | 'override';
    overridePriority?: AcuityPriority;
    decisionReason?: string;
  }) => Promise<string>; // returns created Supabase visit id
  createTransferRequest: (data: {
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
  }) => void;
  updateTransferStatus: (transferId: string, status: TransferStatus) => void;
  advanceQueueStage: (queueId: string, nextStage: QueueStage) => void;
  addQueueItem: (data: { queueType: QueueType; patientName: string; priority: AcuityPriority; station?: string }) => void;
  updateQueueItemAction: (queueId: string, action: 'call_next' | 'in_progress' | 'complete' | 'cancel') => void;
  advanceLabSampleStage: (sampleId: string, nextStage: LabStage) => void;
  acknowledgeAlert: (alertId: string) => void;
  assignAlert: (alertId: string, role: UserRole) => void;
  resolveAlert: (alertId: string) => void;
  markTriageReviewStatus: (patientId: string, status: 'Clinician Confirmed' | 'Needs Clinician Review' | 'Pending Review', notes?: string) => void;
  
  // Notification Toasts
  toasts: ToastNotification[];
  dismissToast: (id: string) => void;
  notify: (title: string, message?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;

  // Refresh & Loading State
  isLoadingTelemetry: boolean;
  refreshTelemetry: () => void;
  lastTelemetrySync: string;

  // Patients Service API state
  patientSourceMeta: {
    source: 'live_backend' | 'demo_fallback';
    timestamp: string;
    isLive: boolean;
    error?: string;
  };
  isLoadingPatients: boolean;
  refreshPatients: () => Promise<void>;

  // Bed Management Service API state
  bedSourceMeta: {
    source: 'live_backend' | 'demo_fallback';
    timestamp: string;
    isLive: boolean;
    error?: string;
  };
  isLoadingBeds: boolean;
  refreshBeds: () => Promise<void>;

  // Queue & Lab Pipeline Service API state
  queueSourceMeta: {
    source: 'live_backend' | 'demo_fallback';
    timestamp: string;
    isLive: boolean;
    error?: string;
  };
  isLoadingQueues: boolean;
  refreshQueues: () => Promise<void>;

  // Mobile navigation
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;

  // Confirmation modal helper
  confirmAction: {
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null;
  requestConfirmation: (params: { title: string; description: string; confirmLabel?: string; onConfirm: () => void }) => void;
  closeConfirmation: () => void;

  // Simulation Controls
  surgeActive: boolean;
  triggerSurgeScenario: () => void;
  resetToBaseline: () => void;
}

export interface ToastNotification {
  id: string;
  title: string;
  message?: string;
  type: 'success' | 'info' | 'warning' | 'error';
  timestamp: string;
}

const HospitalContext = createContext<HospitalContextType | undefined>(undefined);

export const HospitalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const activeRole: UserRole = user?.role ?? 'Nurse';
  const actorLabel = user ? `${user.name} (${user.role})` : activeRole;
  const [selectedHospitalName, setSelectedHospitalName] = useState<string>(HOSPITAL_METRICS_BASELINE.name);
  const [isLiveFeedOnline, setIsLiveFeedOnline] = useState<boolean>(true);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  
  const [beds, setBeds] = useState<Bed[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [labSamples, setLabSamples] = useState<LabSample[]>([]);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [alerts, setAlerts] = useState<HospitalAlert[]>([]);
  const [partnerHospitals, setPartnerHospitals] = useState<PartnerHospital[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [surgeActive, setSurgeActive] = useState<boolean>(false);
  const [isLoadingTelemetry, setIsLoadingTelemetry] = useState<boolean>(false);
  const [lastTelemetrySync, setLastTelemetrySync] = useState<string>('Just now (Live)');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [confirmAction, setConfirmAction] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const [patientSourceMeta, setPatientSourceMeta] = useState<{
    source: 'live_backend' | 'demo_fallback';
    timestamp: string;
    isLive: boolean;
    error?: string;
  }>({
    source: 'demo_fallback',
    timestamp: 'Initial (Local)',
    isLive: false,
  });
  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(false);

  const refreshPatients = async () => {
    setIsLoadingPatients(true);
    try {
      const { data, error } = await requireSupabase().from('visits').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      setPatients((data ?? []).map(row => ({
        id: row.id, mrn: row.id, name: row.display_name || 'DEMO visit', age: row.age_years ?? 0,
        gender: row.sex === 'F' ? 'Female' : row.sex === 'M' ? 'Male' : 'Other',
        department: row.department || 'Emergency', arrivalTime: row.created_at, chiefComplaint: row.complaint || '',
        vitals: row.vitals || {}, acuityPriority: Number(String(row.level || '3').replace(/\D/g, '')) || 3,
        status: row.stage === 'waiting' ? 'Waiting Triage' : 'Triaged', triageNotes: '',
        knownConditions: row.known_conditions ? [row.known_conditions] : [], currentMedicines: [],
        clinicianReviewStatus: 'Pending Review', journey: [],
      } as Patient)));
      setPatientSourceMeta({
        source: 'live_backend', timestamp: new Date().toISOString(), isLive: true,
      });
    } catch (err: unknown) {
      setPatientSourceMeta({ source: 'demo_fallback', timestamp: new Date().toISOString(), isLive: false, error: err instanceof Error ? err.message : 'Supabase request failed' });
    } finally {
      setIsLoadingPatients(false);
    }
  };

  const [bedSourceMeta, setBedSourceMeta] = useState<{
    source: 'live_backend' | 'demo_fallback';
    timestamp: string;
    isLive: boolean;
    error?: string;
  }>({
    source: 'demo_fallback',
    timestamp: 'Initial (Local)',
    isLive: false,
  });
  const [isLoadingBeds, setIsLoadingBeds] = useState<boolean>(false);

  const refreshBeds = async () => {
    setIsLoadingBeds(true);
    try {
      const { data, error } = await requireSupabase().from('beds').select('*').order('ward').order('label');
      if (error) throw error;
      setBeds((data ?? []).map(row => ({
        id: row.id, code: row.label, ward: row.ward, careLevel: row.care_level || 'General Medical',
        specialty: 'General', equipment: row.equipment || [],
        status: ({ free: 'Available', held: 'Reserved', occupied: 'Occupied', cleaning: 'Cleaning' } as const)[row.status as 'free' | 'held' | 'occupied' | 'cleaning'] || 'Unknown/Stale',
        lastUpdated: row.held_until || new Date().toISOString(), assignedPatientId: row.visit_id || undefined,
        assignedPatientName: row.held_by_name || undefined,
      } as Bed)));
      setBedSourceMeta({ source: 'live_backend', timestamp: new Date().toISOString(), isLive: true });
    } catch (err: unknown) {
      setBedSourceMeta({ source: 'demo_fallback', timestamp: new Date().toISOString(), isLive: false, error: err instanceof Error ? err.message : 'Supabase request failed' });
    } finally {
      setIsLoadingBeds(false);
    }
  };

  const [queueSourceMeta, setQueueSourceMeta] = useState<{
    source: 'live_backend' | 'demo_fallback';
    timestamp: string;
    isLive: boolean;
    error?: string;
  }>({
    source: 'demo_fallback',
    timestamp: 'Initial (Local)',
    isLive: false,
  });
  const [isLoadingQueues, setIsLoadingQueues] = useState<boolean>(false);

  const refreshQueues = async () => {
    setIsLoadingQueues(true);
    try {
      const { data, error } = await requireSupabase().from('visits').select('*').order('created_at', { ascending: true });
      if (error) throw error;
      setQueues((data ?? []).map(row => ({
        id: row.id, token: row.id.slice(0, 8), queueType: 'OPD', patientId: row.id,
        patientName: row.display_name || 'DEMO visit', priority: Number(String(row.level || '3').replace(/\D/g, '')) || 3,
        arrivalTime: row.created_at, stage: row.stage === 'called' || row.stage === 'with_doctor' ? 'In Consultation' : row.stage === 'completed' ? 'Completed' : 'Waiting Call',
        estimatedWaitMins: 0, assignedDoctorOrStation: row.department || 'Triage',
        status: row.stage === 'completed' ? 'Completed' : 'Active',
      } as QueueItem)));
      setLabSamples([]);
      setQueueSourceMeta({ source: 'live_backend', timestamp: new Date().toISOString(), isLive: true });
    } catch (err: unknown) {
      setQueueSourceMeta({ source: 'demo_fallback', timestamp: new Date().toISOString(), isLive: false, error: err instanceof Error ? err.message : 'Supabase request failed' });
    } finally {
      setIsLoadingQueues(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    refreshPatients();
    refreshBeds();
    refreshQueues();
  }, [isAuthenticated]);

  const selectedPatient = patients.find(p => p.id === selectedPatientId) || null;

  const notify = (title: string, message?: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newToast: ToastNotification = {
      id,
      title,
      message,
      type,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setToasts(prev => [newToast, ...prev.slice(0, 4)]); // Keep at most 5 toasts
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const refreshTelemetry = () => {
    setIsLoadingTelemetry(true);
    setTimeout(() => {
      setIsLoadingTelemetry(false);
      setLastTelemetrySync('Just now');
      notify('Telemetry Synchronized', 'All ward beds, analyzer queues, and partner capacity polled successfully.', 'info');
    }, 600);
  };

  const requestConfirmation = (params: { title: string; description: string; confirmLabel?: string; onConfirm: () => void }) => {
    setConfirmAction({
      isOpen: true,
      title: params.title,
      description: params.description,
      confirmLabel: params.confirmLabel || 'Confirm Action',
      onConfirm: () => {
        params.onConfirm();
        setConfirmAction(null);
      },
    });
  };

  const closeConfirmation = () => setConfirmAction(null);

  const logAction = (
    actionType: AuditLogEntry['actionType'],
    details: string,
    extra?: { patientId?: string; referenceId?: string }
  ) => {
    const newEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actionType,
      actorName: actorLabel,
      actorRole: activeRole,
      details,
      patientId: extra?.patientId,
      referenceId: extra?.referenceId,
    };
    setAuditLogs(prev => [newEntry, ...prev]);
  };

  const updateBedStatus = (bedId: string, status: BedStatus) => {
    setBeds(prev => prev.map(b => {
      if (b.id === bedId) {
        return {
          ...b,
          status,
          staleFeedAlert: false,
          lastUpdated: new Date().toISOString(),
          cleaningProgressMinutes: status === 'Cleaning' ? 15 : undefined,
          assignedPatientName: status === 'Available' ? undefined : b.assignedPatientName,
        };
      }
      return b;
    }));
    logAction('Bed Status Change', `Bed status updated to "${status}" for bed ID ${bedId}`, { referenceId: bedId });
    notify('Bed Status Updated', `Bed ${bedId} updated to "${status}"`, 'info');

    if (supabase) void supabase.from('beds').update({ status: ({ Available: 'free', Occupied: 'occupied', Cleaning: 'cleaning', Reserved: 'held' } as const)[status as 'Available' | 'Occupied' | 'Cleaning' | 'Reserved'] || 'free' }).eq('id', bedId);
  };

  const reserveBed = (bedId: string, patientName: string) => {
    setBeds(prev => prev.map(b => {
      if (b.id === bedId) {
        return {
          ...b,
          status: 'Reserved',
          assignedPatientName: `Reserved: ${patientName}`,
          lastUpdated: new Date().toISOString(),
        };
      }
      return b;
    }));
    logAction('Bed Status Change', `Reserved bed ID ${bedId} for patient ${patientName}`, { referenceId: bedId });
    notify('Bed Successfully Reserved', `Reserved bed ${bedId} for ${patientName}`, 'success');

    if (supabase) void supabase.rpc('hold_bed', { p_bed: bedId, p_name: patientName });
  };

  const reviewTriage = (
    patientId: string,
    decision: 'confirm' | 'override',
    overridePriority?: AcuityPriority,
    reason?: string
  ) => {
    const savedReason =
      (reason ?? '').trim() ||
      (decision === 'confirm'
        ? 'Nurse verified advisory priority, red flags, and department routing'
        : 'Clinician clinical assessment override');

    let resultingPriority: AcuityPriority = overridePriority ?? 3;

    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        const finalPriority = decision === 'override' && overridePriority ? overridePriority : p.acuityPriority;
        resultingPriority = finalPriority;
        return {
          ...p,
          acuityPriority: finalPriority,
          clinicianReviewStatus: decision === 'confirm' ? 'Clinician Confirmed' : 'Clinician Overridden',
          triageDecisionReason: savedReason,
          clinicianOverrideReason: decision === 'override' ? savedReason : undefined,
          reviewedBy: `${actorLabel}`,
          reviewedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: p.status === 'Waiting Triage' ? 'Triaged' : p.status,
          journey: [
            ...p.journey,
            {
              id: `j-${Date.now()}`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              stage: 'Triage',
              location: 'Triage Review Suite',
              performer: `${actorLabel}`,
              notes:
                decision === 'confirm'
                  ? `Accepted advisory priority P${finalPriority}. Reason: ${savedReason}`
                  : `Overridden to Priority P${finalPriority}. Reason: ${savedReason}`,
              completed: true,
            }
          ]
        };
      }
      return p;
    }));

    if (supabase) {
      const nextLevel = decision === 'override' && overridePriority ? String(overridePriority) : String(resultingPriority);
      void supabase.from('visits').update({
        level: nextLevel, overridden: decision === 'override', override_reason: decision === 'override' ? savedReason : null,
      }).eq('id', patientId);
      void supabase.from('audit_log').insert({
        actor_name: actorLabel, action: decision === 'override' ? 'triage_override' : 'triage_accepted', target: patientId,
        details: { level: nextLevel, reason: savedReason },
      });
    }

    if (decision === 'confirm') {
      logAction(
        'Clinician Confirmation',
        `Accepted triage priority P${resultingPriority} for patient ${patientId}. Reason: ${savedReason}`,
        { patientId }
      );
      notify('Triage Assessment Accepted', `Priority accepted and saved with reason.`, 'success');
    } else {
      logAction(
        'Clinician Override',
        `Overrode triage priority to P${overridePriority} for patient ${patientId}. Reason: ${savedReason}`,
        { patientId }
      );
      notify('Triage Priority Overridden', `Acuity set to P${overridePriority}: ${savedReason}`, 'warning');
    }
  };

  const submitNewTriageCase = async (data: {
    name: string;
    age: number;
    ageMonths?: number | null;
    gender: 'Female' | 'Male' | 'Other';
    pregnant?: 'yes' | 'no' | 'unknown';
    arrivalMode?: 'walk_in' | 'family' | 'ambulance' | 'bike' | 'car' | 'auto' | 'cab' | 'private_vehicle' | 'taxi' | 'walking';
    arrivalTimestamp?: string;
    visitCode?: string;
    department: string;
    chiefComplaint: string;
    vitals: VitalSigns;
    knownConditions?: string[];
    currentMedicines?: string[];
    triageResult: TriageRawResult;
    decision?: 'confirm' | 'override';
    overridePriority?: AcuityPriority;
    decisionReason?: string;
  }): Promise<string> => {
    const full = data.triageResult;
    const hasDecision = data.decision === 'confirm' || data.decision === 'override';
    const finalPriority: AcuityPriority =
      data.decision === 'override' && data.overridePriority
        ? data.overridePriority
        : full.level === 'ABSTAIN' ? 2 : full.level;
    const savedLevel = data.decision === 'override' && data.overridePriority
      ? data.overridePriority
      : full.level;
    const savedReason = (data.decisionReason ?? '').trim();

    const newId = crypto.randomUUID();
    const newMrn = data.visitCode ?? `OPD-${newId.slice(0, 8).toUpperCase()}`;
    const arrivalTimestamp = data.arrivalTimestamp ?? new Date().toISOString();
    const nowTime = new Date(arrivalTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const reviewStatus: Patient['clinicianReviewStatus'] =
      data.decision === 'confirm'
        ? 'Clinician Confirmed'
        : data.decision === 'override'
        ? 'Clinician Overridden'
        : full.abstained
        ? 'Needs Clinician Review'
        : 'Pending Review';

    const resolvedDecisionReason = hasDecision
      ? savedReason ||
        (data.decision === 'confirm'
          ? 'Nurse accepted triage console assessment'
          : 'Nurse clinical priority override')
      : undefined;

    const journeyEvents: Patient['journey'] = [
      {
        id: `j-${Date.now()}-1`,
        timestamp: nowTime,
        stage: 'Arrival',
        location: `${data.department} Reception`,
        performer: 'Intake Desk',
        notes: 'Encounter registered via Nurse Triage Console',
        completed: true,
      },
      {
        id: `j-${Date.now()}-2`,
        timestamp: nowTime,
        stage: 'Triage',
        location: 'Triage Bay',
        performer: hasDecision ? actorLabel : 'Triage Support Engine',
        notes: hasDecision
          ? data.decision === 'confirm'
            ? `Accepted priority P${finalPriority} (${data.department}). Reason: ${resolvedDecisionReason}`
            : `Overridden to P${finalPriority} (${data.department}). Reason: ${resolvedDecisionReason}`
          : full.abstained
          ? `Engine abstained (${full.abstentionMessage}). Sent for immediate nurse evaluation.`
          : `Rules-only Level ${full.level} calculated. Awaiting clinician sign-off.`,
        completed: hasDecision,
      },
    ];

    const newPatient: Patient = {
      id: newId,
      mrn: newMrn,
      name: data.name,
      age: data.age,
      gender: data.gender,
      department: data.department,
      arrivalTime: arrivalTimestamp,
      chiefComplaint: data.chiefComplaint,
      vitals: data.vitals,
      knownConditions: data.knownConditions,
      currentMedicines: data.currentMedicines,
      acuityPriority: finalPriority,
      status: hasDecision ? 'Triaged' : 'Waiting Triage',
      triageNotes: full.abstained
        ? `${full.abstentionMessage}: ${full.reasons.join('; ')}`
        : `Rules-only recommendation: Level ${full.level}. Reasons: ${full.reasons.join('; ')}`,
      triageDecisionReason: resolvedDecisionReason,
      clinicianOverrideReason: data.decision === 'override' ? resolvedDecisionReason : undefined,
      triageSnapshot: {
        suggestedDepartment: full.department,
        redFlags: full.redFlags,
        plainReasons: full.reasons,
        warnings: full.warnings,
        matchedSymptomTags: [],
        geminiExtraTags: [],
        abstained: full.abstained,
        abstentionHeadline: full.abstentionMessage,
      },
      clinicianReviewStatus: reviewStatus,
      reviewedBy: hasDecision ? actorLabel : undefined,
      reviewedAt: hasDecision ? nowTime : undefined,
      journey: journeyEvents,
    };

    const client = requireSupabase();
    const safePregnancy = data.gender === 'Male' ? 'no' : data.pregnant ?? 'unknown';
    const { error: insertError } = await client.from('visits').insert({
      // visit_code is an optional later migration; reasons.visit_code works on the base schema too.
      id: newId, display_name: data.name.trim() || null, age_years: data.age, age_months: data.age < 2 ? data.ageMonths ?? null : null,
      sex: data.gender === 'Female' ? 'F' : data.gender === 'Male' ? 'M' : 'Other', pregnant: safePregnancy,
      arrival_mode: data.arrivalMode ?? 'walk_in', created_at: arrivalTimestamp,
      vitals: data.vitals, complaint: data.chiefComplaint, known_conditions: (data.knownConditions ?? []).join(', '),
      tags: [], level: String(savedLevel), department: data.department || null,
      red_flags: full.redFlags, reasons: {
        visit_code: newMrn, token_number: `T-${newMrn.slice(-4)}`, arrival_timestamp: arrivalTimestamp,
        consultation_minutes: null, consult_start_timestamp: null, trace: full.reasons,
        current_medications: data.currentMedicines ?? [],
      }, rule_ids: full.rulesFired,
      stage: 'waiting', stage_changed_by_name: actorLabel, visit_notes: '', overridden: data.decision === 'override',
      override_reason: data.decision === 'override' ? resolvedDecisionReason : null, provisional: !hasDecision,
    });
    if (insertError) {
      const code = (insertError as { code?: string }).code;
      if (code === '42501') throw new Error('Your staff session does not have permission to save visits. Sign out and back in, then verify the Nurse/Admin role in Supabase.');
      if (code === '42703' || code === '42P01') throw new Error('The Supabase schema is missing a required visit field. Apply the project SQL migrations, then retry.');
      throw new Error('Supabase rejected the visit save. Check that the staff session is active and the visits schema is up to date.');
    }
    const { error: auditError } = await client.from('audit_log').insert({
      actor_name: actorLabel, action: data.decision === 'override' ? 'triage_override' : data.decision === 'confirm' ? 'triage_accepted' : 'triage_recommendation',
      target: newId, details: { decision: data.decision ?? 'recommendation', reason: resolvedDecisionReason ?? null, level: finalPriority },
    });
    if (auditError) {
      await client.from('visits').delete().eq('id', newId);
      throw new Error('The visit was not saved because the required audit event failed. Verify the staff audit_log insert policy and retry.');
    }
    setPatients(prev => [newPatient, ...prev]);

    // Add to Queue
    const newQueueItem: QueueItem = {
      id: `q-${Date.now()}`,
      token: data.department === 'Emergency' ? `EMG-${Math.floor(100 + Math.random() * 900)}` : `OPD-${Math.floor(200 + Math.random() * 800)}`,
      queueType: 'OPD',
      patientId: newId,
      patientName: data.name,
      priority: finalPriority,
      arrivalTime: newPatient.arrivalTime,
      stage: 'Waiting Call',
      estimatedWaitMins: finalPriority === 1 ? 0 : finalPriority === 2 ? 10 : 25,
      assignedDoctorOrStation: `${data.department}`,
      status: finalPriority <= 2 ? 'Fast-Track' : 'Active',
    };
    setQueues(prev => [newQueueItem, ...prev]);

    if (data.decision === 'confirm') {
      logAction(
        'Clinician Confirmation',
        `Accepted triage assessment P${finalPriority} (${data.department}) for ${data.name} (${newMrn}). Reason: ${resolvedDecisionReason}`,
        { patientId: newId }
      );
      notify('Triage Accepted & Saved', `${data.name} routed to ${data.department} at P${finalPriority}.`, 'success');
    } else if (data.decision === 'override') {
      logAction(
        'Clinician Override',
        `Overrode triage priority to P${finalPriority} (${data.department}) for ${data.name} (${newMrn}). Reason: ${resolvedDecisionReason}`,
        { patientId: newId }
      );
      notify('Triage Overridden & Saved', `${data.name} set to P${finalPriority} (${data.department}). Reason logged.`, 'warning');
    } else {
      logAction(
        'Triage Recommendation',
        full.abstained
          ? `Abstained on ${data.name} (${newMrn}) — sent to nurse now (${full.reasons.join('; ')}).`
          : `Rules-only Level ${full.level} (${data.department || 'Department: see Replay'}) generated for ${data.name} (${newMrn}).`,
        { patientId: newId }
      );
      notify(
        full.abstained ? 'Nurse Assessment Required' : 'Encounter Registered',
        full.abstained
          ? `${data.name} flagged: Cannot assess — send to nurse now`
          : `${data.name} queued with rules-only Level ${full.level}`,
        full.abstained ? 'warning' : 'success'
      );
    }

    return newId;
  };

  const createTransferRequest = (data: {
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
  }) => {
    const newTrf: TransferRequest = {
      id: `trf-${Date.now()}`,
      referenceNo: `TRF-2026-${Math.floor(100 + Math.random() * 900)}`,
      patientId: data.patientId,
      patientName: data.patientName,
      age: data.age,
      originWard: data.originWard,
      targetHospitalId: data.targetHospitalId,
      targetHospitalName: data.targetHospitalName,
      requiredCareLevel: data.requiredCareLevel,
      requiredEquipment: data.requiredEquipment,
      clinicalIndication: data.clinicalIndication,
      urgency: data.urgency,
      transportMode: data.transportMode,
      status: 'Pending Review',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setTransfers(prev => [newTrf, ...prev]);
    logAction('Transfer Request', `Transfer requested for ${data.patientName} to ${data.targetHospitalName} (${data.urgency})`, { referenceId: newTrf.referenceNo, patientId: data.patientId });
    notify('Transfer Request Dispatched', `Submitted request for ${data.patientName} to ${data.targetHospitalName}`, 'info');
  };

  const updateTransferStatus = (transferId: string, status: TransferStatus) => {
    setTransfers(prev => prev.map(t => {
      if (t.id === transferId) {
        return {
          ...t,
          status,
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          authorizedBy: status === 'Accepted' ? `${activeRole} (Authorized)` : t.authorizedBy,
        };
      }
      return t;
    }));
    logAction('Transfer Approval', `Transfer request ${transferId} state updated to "${status}"`, { referenceId: transferId });
    notify('Transfer Status Updated', `Transfer state set to "${status}"`, 'info');
  };

  const advanceQueueStage = (queueId: string, nextStage: QueueStage) => {
    setQueues(prev => prev.map(q => {
      if (q.id === queueId) {
        return {
          ...q,
          stage: nextStage,
          status: nextStage === 'Completed' ? 'Completed' : nextStage === 'Cancelled' ? 'Cancelled' : nextStage === 'In Consultation' ? 'Called' : q.status,
          estimatedWaitMins: nextStage === 'In Consultation' || nextStage === 'Completed' || nextStage === 'Cancelled' ? 0 : q.estimatedWaitMins,
        };
      }
      return q;
    }));
    logAction('Queue Stage Change', `Queue item ${queueId} moved to stage "${nextStage}"`, { referenceId: queueId });
    notify('Queue Stage Advanced', `Token moved to stage "${nextStage}"`, 'info');

    const queueItem = queues.find(item => item.id === queueId);
    const visitId = queueItem?.patientId;
    if (supabase && visitId && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(visitId)) {
      void supabase.rpc('set_visit_stage', { p_visit: visitId, p_stage: ({ 'Waiting Call': 'waiting', 'In Consultation': 'with_doctor', 'Under Investigation': 'called', 'Awaiting Bed': 'in_bed', Completed: 'completed', Cancelled: 'left' } as const)[nextStage], p_actor_name: actorLabel })
        .then(({ error }) => { if (error) { notify('Queue stage was not saved', 'Refresh and check the visit stage before retrying.', 'error'); void refreshQueues(); } });
    }
  };

  const addQueueItem = (data: { queueType: QueueType; patientName: string; priority: AcuityPriority; station?: string }) => {
    const prefix = data.queueType === 'OPD' ? 'OPD' : data.queueType === 'IPD Admission' ? 'ADM' : 'LAB';
    const num = Math.floor(100 + Math.random() * 900);
    const token = `${prefix}-${num}`;
    const newId = `q-${Date.now()}`;
    const estWait = data.priority === 1 ? 0 : data.priority === 2 ? 8 : data.priority === 3 ? 18 : 30;

    const newItem: QueueItem = {
      id: newId,
      token,
      queueType: data.queueType,
      patientId: `pt-${num}`,
      patientName: data.patientName,
      priority: data.priority,
      arrivalTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      stage: 'Waiting Call',
      estimatedWaitMins: estWait,
      assignedDoctorOrStation: data.station || (data.queueType === 'OPD' ? 'Room 3 — Dr. Archana Rao' : data.queueType === 'IPD Admission' ? 'Inpatient Bed Admission Desk' : 'Diagnostic Phlebotomy Bay 1'),
      status: data.priority <= 2 ? 'Fast-Track' : 'Active',
    };

    setQueues(prev => [newItem, ...prev]);
    logAction('Queue Stage Change', `Issued token ${token} for ${data.patientName} (${data.queueType}, P${data.priority})`, { referenceId: token });
    notify('Queue Token Issued', `Token ${token} assigned to ${data.patientName}`, 'success');

  };

  const updateQueueItemAction = (queueId: string, action: 'call_next' | 'in_progress' | 'complete' | 'cancel') => {
    const target = queues.find(q => q.id === queueId);
    const token = target ? target.token : queueId;

    if (action === 'call_next') {
      advanceQueueStage(queueId, 'In Consultation');
    } else if (action === 'in_progress') {
      setQueues(prev => prev.map(q => q.id === queueId ? { ...q, stage: 'In Consultation', status: 'Active' } : q));
      logAction('Queue Stage Change', `Token ${token} set to in-progress consultation`, { referenceId: token });
      notify('Consultation In-Progress', `Patient consultation started for ${token}`, 'info');
    } else if (action === 'complete') {
      advanceQueueStage(queueId, 'Completed');
    } else if (action === 'cancel') {
      setQueues(prev => prev.map(q => q.id === queueId ? { ...q, stage: 'Cancelled', status: 'Cancelled', estimatedWaitMins: 0 } : q));
      logAction('Queue Stage Change', `Token ${token} cancelled by ${activeRole}`, { referenceId: token });
      notify('Queue Token Cancelled', `Token ${token} removed from active queue`, 'warning');
    }

    const visitId = target?.patientId;
    if (supabase && visitId && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(visitId)) {
      const nextStage = action === 'complete' ? 'completed' : action === 'cancel' ? 'left' : action === 'in_progress' ? 'with_doctor' : null;
      if (nextStage) void supabase.rpc('set_visit_stage', { p_visit: visitId, p_stage: nextStage, p_actor_name: actorLabel })
        .then(({ error }) => { if (error) { notify('Queue stage was not saved', 'Refresh and check the visit stage before retrying.', 'error'); void refreshQueues(); } });
    }
  };

  const advanceLabSampleStage = (sampleId: string, nextStage: LabStage) => {
    setLabSamples(prev => prev.map(s => {
      if (s.id === sampleId) {
        return {
          ...s,
          stage: nextStage,
          isBottleneck: false,
          collectedAt: nextStage === 'Processing' && !s.collectedAt ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : s.collectedAt,
        };
      }
      return s;
    }));
    notify('Diagnostic Specimen Advanced', `Sample advanced to ${nextStage}`, 'info');

  };

  const acknowledgeAlert = (alertId: string) => {
    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        return { ...a, acknowledged: true, acknowledgedBy: `${activeRole} (Active Session)` };
      }
      return a;
    }));
    logAction('Alert Acknowledged', `Alert ID ${alertId} acknowledged`, { referenceId: alertId });
    notify('Alert Acknowledged', `Incident acknowledged by ${activeRole}`, 'warning');
  };

  const assignAlert = (alertId: string, role: UserRole) => {
    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        return { ...a, assignedRole: role };
      }
      return a;
    }));
    logAction('Alert Assigned', `Alert ID ${alertId} reassigned to ${role}`, { referenceId: alertId });
    notify('Alert Assigned', `Incident assigned to ${role}`, 'info');
  };

  const resolveAlert = (alertId: string) => {
    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        return { ...a, resolved: true };
      }
      return a;
    }));
    notify('Alert Resolved', 'System operational parameter restored to normal', 'success');
  };

  const markTriageReviewStatus = (
    patientId: string, 
    status: 'Clinician Confirmed' | 'Needs Clinician Review' | 'Pending Review',
    notes?: string
  ) => {
    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...p,
          clinicianReviewStatus: status,
          reviewedBy: status === 'Clinician Confirmed' ? `${activeRole} (Signed-Off)` : p.reviewedBy,
          reviewedAt: status === 'Clinician Confirmed' ? timeNow : p.reviewedAt,
          journey: [
            ...p.journey,
            {
              id: `j-${Date.now()}`,
              timestamp: timeNow,
              stage: 'Triage',
              location: 'Triage Suite',
              performer: `${activeRole}`,
              notes: notes || `Clinician review status marked as: "${status}"`,
              completed: status === 'Clinician Confirmed',
            }
          ]
        };
      }
      return p;
    }));

    logAction('Clinician Confirmation', `Patient ${patientId} triage status updated to "${status}". ${notes || ''}`, { patientId });
    notify('Triage Status Updated', `Patient triage status set to "${status}"`, status === 'Clinician Confirmed' ? 'success' : 'info');
  };

  const triggerSurgeScenario = () => {
    setSurgeActive(true);
    // Mark 2 ICU beds as occupied immediately
    setBeds(prev => prev.map(b => {
      if (b.id === 'b-icu-03') return { ...b, status: 'Occupied', assignedPatientName: 'SURGE: Severe ARDS Admission' };
      if (b.id === 'b-sicu-03') return { ...b, status: 'Occupied', assignedPatientName: 'SURGE: Emergency Laparotomy' };
      return b;
    }));

    // Add critical alert
    const surgeAlert: HospitalAlert = {
      id: `alt-surge-${Date.now()}`,
      title: 'CRITICAL SURGE PROTOCOL ACTIVATED: Mass Inflow Incident',
      message: 'Sudden influx of 8 critical casualties from highway multi-vehicle collision. Emergency diversion protocol recommended.',
      severity: 'Critical',
      category: 'Capacity',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      acknowledged: false,
      resolved: false,
      assignedRole: 'Admin',
      targetLink: '/partner-hospitals',
    };
    setAlerts(prev => [surgeAlert, ...prev]);

    logAction('Alert Acknowledged', 'Emergency Mass Surge Scenario activated. Diverting non-critical admissions and alerting partner network.');
  };

  const resetToBaseline = () => {
    setSurgeActive(false);
    setBeds(INITIAL_BEDS);
    setPatients(INITIAL_PATIENTS);
    setQueues(INITIAL_QUEUES);
    setLabSamples(INITIAL_LAB_SAMPLES);
    setTransfers(INITIAL_TRANSFERS);
    setAlerts(INITIAL_ALERTS);
    setPartnerHospitals(INITIAL_PARTNER_HOSPITALS);
    setAuditLogs(INITIAL_AUDIT_LOG);
    setSelectedPatientId(null);
  };

  return (
    <HospitalContext.Provider
      value={{
        activeRole,
        selectedHospitalName,
        setSelectedHospitalName,
        isLiveFeedOnline,
        setIsLiveFeedOnline,
        globalSearch,
        setGlobalSearch,
        beds,
        patients,
        queues,
        labSamples,
        transfers,
        alerts,
        partnerHospitals,
        auditLogs,
        selectedPatientId,
        setSelectedPatientId,
        selectedPatient,
        updateBedStatus,
        reserveBed,
        reviewTriage,
        submitNewTriageCase,
        createTransferRequest,
        updateTransferStatus,
        advanceQueueStage,
        addQueueItem,
        updateQueueItemAction,
        advanceLabSampleStage,
        acknowledgeAlert,
        assignAlert,
        resolveAlert,
        markTriageReviewStatus,
        toasts,
        dismissToast,
        notify,
        isLoadingTelemetry,
        refreshTelemetry,
        lastTelemetrySync,
        patientSourceMeta,
        isLoadingPatients,
        refreshPatients,
        bedSourceMeta,
        isLoadingBeds,
        refreshBeds,
        queueSourceMeta,
        isLoadingQueues,
        refreshQueues,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        confirmAction,
        requestConfirmation,
        closeConfirmation,
        surgeActive,
        triggerSurgeScenario,
        resetToBaseline,
      }}
    >
      {children}
    </HospitalContext.Provider>
  );
};

export const useHospital = () => {
  const context = useContext(HospitalContext);
  if (!context) {
    throw new Error('useHospital must be used within a HospitalProvider');
  }
  return context;
};
