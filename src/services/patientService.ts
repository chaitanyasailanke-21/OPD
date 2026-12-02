import { Patient, VitalSigns } from '../types';
import { INITIAL_PATIENTS } from '../data/mockData';
import { API_BASE_URL, ApiResponseMeta } from './apiClient';

export interface PatientRegistrationPayload {
  name: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  department: 'Emergency' | 'Outpatient' | 'Cardiology' | 'Internal Medicine' | 'Pediatrics' | 'Trauma';
  chiefComplaint: string;
  vitals: VitalSigns;
  abhaId?: string;
}

/**
 * Fetch list of patients from FastAPI backend with fallback to mockData if unreachable.
 */
export async function getPatients(
  searchQuery?: string,
  departmentFilter?: string
): Promise<ApiResponseMeta<Patient[]>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const url = new URL(`${API_BASE_URL}/api/patients`);
    if (searchQuery) url.searchParams.set('search', searchQuery);
    if (departmentFilter && departmentFilter !== 'All') url.searchParams.set('department', departmentFilter);

    const response = await fetch(url.toString(), {
      signal: controller.signal,
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const liveData: Patient[] = await response.json();
    return {
      data: liveData,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';
    // Graceful fallback to initial mock data filtered as requested
    let filtered = [...INITIAL_PATIENTS];
    if (departmentFilter && departmentFilter !== 'All') {
      filtered = filtered.filter(p => p.department === departmentFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        (p.abhaId && p.abhaId.toLowerCase().includes(q))
      );
    }

    return {
      data: filtered,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — using in-memory demo data`,
    };
  }
}

/**
 * Register a new patient via FastAPI POST /api/patients with local fallback.
 */
export async function registerPatientApi(
  payload: PatientRegistrationPayload
): Promise<ApiResponseMeta<Patient>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/patients`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.message || `HTTP ${response.status}`);
    }

    const newPatient: Patient = await response.json();
    return {
      data: newPatient,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    // Fallback: create synthetic in-memory patient
    const fallbackId = `pt-${Date.now().toString().slice(-4)}`;
    const fallbackMrn = `MRN-2026-${Math.floor(100 + Math.random() * 900)}`;
    const syntheticPatient: Patient = {
      id: fallbackId,
      mrn: fallbackMrn,
      name: payload.name,
      age: payload.age,
      gender: payload.gender,
      department: payload.department,
      arrivalTime: 'Just now',
      chiefComplaint: payload.chiefComplaint,
      vitals: payload.vitals,
      acuityPriority: 3,
      status: 'Triaged',
      attendingStaff: 'Triage Team',
      clinicianReviewStatus: 'Pending Review',
      journey: [
        {
          id: `j-${Date.now()}-1`,
          timestamp: 'Just now',
          stage: 'Arrival',
          location: `${payload.department} Reception`,
          performer: 'Triage Nurse',
          notes: `Walk-in registration: ${payload.chiefComplaint}`,
          completed: true,
        },
        {
          id: `j-${Date.now()}-2`,
          timestamp: 'Just now',
          stage: 'Triage',
          location: 'Triage Desk',
          performer: 'Triage Nurse',
          notes: 'Vitals recorded; pending clinician priority confirmation.',
          completed: true,
        },
      ],
      abhaId: payload.abhaId,
    };

    return {
      data: syntheticPatient,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — registered in demo memory`,
    };
  }
}
