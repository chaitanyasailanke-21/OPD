import { Bed, BedStatus, CareLevel, EquipmentType } from '../types';
import { INITIAL_BEDS } from '../data/mockData';
import { API_BASE_URL, ApiResponseMeta } from './apiClient';

export interface WardInfo {
  id: string;
  name: string;
  careLevel: CareLevel;
  specialty: string;
}

export interface BedStatusUpdatePayload {
  status: BedStatus;
  actorName?: string;
  actorRole?: string;
  notes?: string;
}

export interface BedReservePayload {
  patientName: string;
  patientId?: string;
  actorName?: string;
  actorRole?: string;
}

/**
 * Fetch list of ward beds from FastAPI backend with fallback to mockData if unreachable.
 */
export async function getBeds(
  wardFilter?: string,
  careLevelFilter?: string,
  statusFilter?: string
): Promise<ApiResponseMeta<Bed[]>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const url = new URL(`${API_BASE_URL}/api/beds`);
    if (wardFilter && wardFilter !== 'All') url.searchParams.set('ward', wardFilter);
    if (careLevelFilter && careLevelFilter !== 'All') url.searchParams.set('care_level', careLevelFilter);
    if (statusFilter && statusFilter !== 'All') url.searchParams.set('status', statusFilter);

    const response = await fetch(url.toString(), {
      signal: controller.signal,
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const liveData: Bed[] = await response.json();
    return {
      data: liveData,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    // Graceful fallback to initial beds dataset
    let filtered = [...INITIAL_BEDS];
    if (wardFilter && wardFilter !== 'All') {
      filtered = filtered.filter(b => b.ward === wardFilter);
    }
    if (careLevelFilter && careLevelFilter !== 'All') {
      filtered = filtered.filter(b => b.careLevel === careLevelFilter);
    }
    if (statusFilter && statusFilter !== 'All') {
      filtered = filtered.filter(b => b.status === statusFilter);
    }

    return {
      data: filtered,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — using in-memory ward bed telemetry`,
    };
  }
}

/**
 * Update bed operational status via PATCH /api/beds/{bed_id}/status
 */
export async function updateBedStatusApi(
  bedId: string,
  status: BedStatus,
  actorName: string = 'Bed Manager',
  actorRole: string = 'Bed Manager',
  notes?: string
): Promise<ApiResponseMeta<Bed>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/beds/${bedId}/status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        status,
        actorName,
        actorRole,
        notes,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.message || `HTTP ${response.status}`);
    }

    const updatedBed: Bed = await response.json();
    return {
      data: updatedBed,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    // Fallback: build updated bed representation
    const existing = INITIAL_BEDS.find(b => b.id === bedId);
    const fallbackBed: Bed = existing
      ? {
          ...existing,
          status,
          staleFeedAlert: false,
          lastUpdated: new Date().toISOString(),
          cleaningProgressMinutes: status === 'Cleaning' ? 15 : undefined,
          assignedPatientName: status === 'Available' ? undefined : existing.assignedPatientName,
        }
      : {
          id: bedId,
          code: bedId.toUpperCase(),
          ward: 'Emergency Bay',
          careLevel: 'General Medical',
          specialty: 'General',
          equipment: [],
          status,
          lastUpdated: new Date().toISOString(),
        };

    return {
      data: fallbackBed,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — bed updated in demo memory`,
    };
  }
}

/**
 * Reserve a bed for an incoming patient via POST /api/beds/{bed_id}/reserve
 */
export async function reserveBedApi(
  bedId: string,
  patientName: string,
  patientId?: string,
  actorName: string = 'Bed Manager',
  actorRole: string = 'Bed Manager'
): Promise<ApiResponseMeta<Bed>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/beds/${bedId}/reserve`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        patientName,
        patientId,
        actorName,
        actorRole,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.message || `HTTP ${response.status}`);
    }

    const reservedBed: Bed = await response.json();
    return {
      data: reservedBed,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    const existing = INITIAL_BEDS.find(b => b.id === bedId);
    const fallbackBed: Bed = existing
      ? {
          ...existing,
          status: 'Reserved',
          assignedPatientName: `Reserved: ${patientName}`,
          lastUpdated: new Date().toISOString(),
        }
      : {
          id: bedId,
          code: bedId.toUpperCase(),
          ward: 'Emergency Bay',
          careLevel: 'ICU',
          specialty: 'General',
          equipment: [],
          status: 'Reserved',
          assignedPatientName: `Reserved: ${patientName}`,
          lastUpdated: new Date().toISOString(),
        };

    return {
      data: fallbackBed,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — bed reserved in demo memory`,
    };
  }
}
