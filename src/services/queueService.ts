import { QueueItem, QueueType, QueueStage, LabSample, LabStage } from '../types';
import { INITIAL_QUEUES, INITIAL_LAB_SAMPLES } from '../data/mockData';
import { API_BASE_URL, ApiResponseMeta } from './apiClient';

export interface QueueCreatePayload {
  queueType: QueueType;
  patientName: string;
  priority?: number;
  station?: string;
}

export interface QueueStageUpdatePayload {
  stage: QueueStage;
  actorName?: string;
  actorRole?: string;
}

export interface QueueActionPayload {
  action: 'call_next' | 'in_progress' | 'complete' | 'cancel';
  actorName?: string;
  actorRole?: string;
}

export interface LabStageUpdatePayload {
  nextStage: LabStage;
  actorName?: string;
  actorRole?: string;
  notes?: string;
}

/**
 * Fetch queue items from FastAPI backend with fallback to mockData if unreachable.
 */
export async function getQueues(
  queueTypeFilter?: string,
  statusFilter?: string
): Promise<ApiResponseMeta<QueueItem[]>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const url = new URL(`${API_BASE_URL}/api/queues`);
    if (queueTypeFilter && queueTypeFilter !== 'All') url.searchParams.set('queue_type', queueTypeFilter);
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

    const liveData: QueueItem[] = await response.json();
    return {
      data: liveData,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    let filtered = [...INITIAL_QUEUES];
    if (queueTypeFilter && queueTypeFilter !== 'All') {
      filtered = filtered.filter(q => q.queueType === queueTypeFilter);
    }
    if (statusFilter && statusFilter !== 'All') {
      filtered = filtered.filter(q => q.status === statusFilter);
    }

    return {
      data: filtered,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — using in-memory queue data`,
    };
  }
}

/**
 * Create a new walk-in queue item via POST /api/queues
 */
export async function createQueueItemApi(
  payload: QueueCreatePayload
): Promise<ApiResponseMeta<QueueItem>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/queues`, {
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

    const newItem: QueueItem = await response.json();
    return {
      data: newItem,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    const prefix = payload.queueType === 'OPD' ? 'OPD' : payload.queueType === 'Diagnostic Lab' ? 'LAB' : 'ADM';
    const fallbackToken = `${prefix}-${Math.floor(100 + Math.random() * 900)}`;
    const syntheticItem: QueueItem = {
      id: `q-${Date.now()}`,
      token: fallbackToken,
      queueType: payload.queueType,
      patientId: `p-walkin-${Date.now().toString().slice(-4)}`,
      patientName: payload.patientName,
      priority: (payload.priority || 3) as any,
      arrivalTime: 'Just now',
      stage: 'Waiting Call',
      estimatedWaitMins: (payload.priority || 3) <= 2 ? 5 : 20,
      assignedDoctorOrStation: payload.station || 'Desk 1',
      status: (payload.priority || 3) <= 2 ? 'Fast-Track' : 'Active',
    };

    return {
      data: syntheticItem,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — queue token created in demo memory`,
    };
  }
}

/**
 * Advance queue item stage via PATCH /api/queues/{queue_id}/stage
 */
export async function updateQueueStageApi(
  queueId: string,
  stage: QueueStage,
  actorName: string = 'Staff Member',
  actorRole: string = 'Nurse'
): Promise<ApiResponseMeta<QueueItem>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/queues/${queueId}/stage`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        stage,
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

    const updatedItem: QueueItem = await response.json();
    return {
      data: updatedItem,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    const existing = INITIAL_QUEUES.find(q => q.id === queueId);
    const fallbackItem: QueueItem = existing
      ? {
          ...existing,
          stage,
          status: stage === 'Completed' ? 'Completed' : stage === 'In Consultation' ? 'Called' : existing.status,
          estimatedWaitMins: stage === 'Completed' ? 0 : existing.estimatedWaitMins,
        }
      : {
          id: queueId,
          token: 'TOKEN',
          queueType: 'OPD',
          patientId: 'pt-demo',
          patientName: 'Demo Patient',
          priority: 3,
          arrivalTime: 'Just now',
          stage,
          estimatedWaitMins: 0,
          assignedDoctorOrStation: 'Desk 1',
          status: stage === 'Completed' ? 'Completed' : 'Active',
        };

    return {
      data: fallbackItem,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — stage updated in demo memory`,
    };
  }
}

/**
 * Execute queue action (call_next, complete, etc.) via POST /api/queues/{queue_id}/action
 */
export async function executeQueueActionApi(
  queueId: string,
  action: 'call_next' | 'in_progress' | 'complete' | 'cancel',
  actorName: string = 'Staff Member',
  actorRole: string = 'Nurse'
): Promise<ApiResponseMeta<QueueItem>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/queues/${queueId}/action`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        action,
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

    const updatedItem: QueueItem = await response.json();
    return {
      data: updatedItem,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    const existing = INITIAL_QUEUES.find(q => q.id === queueId);
    let newStage: QueueStage = existing?.stage || 'In Consultation';
    let newStatus = existing?.status || 'Active';
    let waitMins = existing?.estimatedWaitMins ?? 10;

    if (action === 'call_next') {
      newStage = 'In Consultation';
      newStatus = 'Called';
    } else if (action === 'in_progress') {
      newStage = 'In Consultation';
      newStatus = 'Active';
    } else if (action === 'complete') {
      newStage = 'Completed';
      newStatus = 'Completed';
      waitMins = 0;
    } else if (action === 'cancel') {
      newStage = 'Cancelled';
      newStatus = 'Cancelled';
    }

    const fallbackItem: QueueItem = existing
      ? { ...existing, stage: newStage, status: newStatus as any, estimatedWaitMins: waitMins }
      : {
          id: queueId,
          token: 'TOKEN',
          queueType: 'OPD',
          patientId: 'pt-demo',
          patientName: 'Demo Patient',
          priority: 3,
          arrivalTime: 'Just now',
          stage: newStage,
          estimatedWaitMins: waitMins,
          assignedDoctorOrStation: 'Desk 1',
          status: newStatus as any,
        };

    return {
      data: fallbackItem,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — action executed in demo memory`,
    };
  }
}

/**
 * Fetch lab samples from FastAPI backend with fallback to mockData if unreachable.
 */
export async function getLabSamples(
  stageFilter?: string,
  isBottleneck?: boolean
): Promise<ApiResponseMeta<LabSample[]>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    const url = new URL(`${API_BASE_URL}/api/labs`);
    if (stageFilter && stageFilter !== 'All') url.searchParams.set('stage', stageFilter);
    if (isBottleneck !== undefined) url.searchParams.set('is_bottleneck', String(isBottleneck));

    const response = await fetch(url.toString(), {
      signal: controller.signal,
      credentials: 'include',
      headers: { 'Accept': 'application/json' },
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const liveData: LabSample[] = await response.json();
    return {
      data: liveData,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    let filtered = [...INITIAL_LAB_SAMPLES];
    if (stageFilter && stageFilter !== 'All') {
      filtered = filtered.filter(s => s.stage === stageFilter);
    }
    if (isBottleneck !== undefined) {
      filtered = filtered.filter(s => s.isBottleneck === isBottleneck);
    }

    return {
      data: filtered,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — using in-memory lab pipeline data`,
    };
  }
}

/**
 * Advance lab sample stage via PATCH /api/labs/{sample_id}/stage
 */
export async function updateLabStageApi(
  sampleId: string,
  nextStage: LabStage,
  actorName: string = 'Lab Technician',
  actorRole: string = 'Lab Technician',
  notes?: string
): Promise<ApiResponseMeta<LabSample>> {
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const response = await fetch(`${API_BASE_URL}/api/labs/${sampleId}/stage`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        nextStage,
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

    const updatedSample: LabSample = await response.json();
    return {
      data: updatedSample,
      source: 'live_backend',
      timestamp,
      isLive: true,
    };
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Backend unreachable';

    const existing = INITIAL_LAB_SAMPLES.find(s => s.id === sampleId);
    const fallbackSample: LabSample = existing
      ? {
          ...existing,
          stage: nextStage,
          isBottleneck: nextStage === 'Reporting' ? false : existing.isBottleneck,
          technicianNotes: notes || existing.technicianNotes,
        }
      : {
          id: sampleId,
          sampleCode: 'SMP-DEMO',
          patientId: 'pt-demo',
          patientName: 'Demo Patient',
          testName: 'CBC (Hematology)' as any,
          orderedAt: '08:00 AM',
          stage: nextStage,
          priority: 'Routine',
          elapsedMins: 20,
          targetMins: 45,
          isBottleneck: false,
        };

    return {
      data: fallbackSample,
      source: 'demo_fallback',
      timestamp,
      isLive: false,
      error: `Offline (${errorMsg}) — lab sample stage updated in demo memory`,
    };
  }
}
