/**
 * emergencyService.ts
 *
 * Mock service layer for the Emergency Mode flow.
 * Replace the bodies of these functions with real API calls when the backend
 * emergency-intake endpoint is ready. The shape of the data must not change.
 *
 * Offline resilience:
 *  - submitEmergencyCase() saves to localStorage when network is down.
 *  - retryPendingCases() drains the queue and retries on next call.
 *  - Both functions are idempotent and safe to call repeatedly.
 */

/* ─── Types ────────────────────────────────────────────────────────────────── */

export type Severity = 'CRITICAL' | 'MODERATE' | 'MILD';

export interface GeolocationCapture {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  method: 'gps' | 'typed' | 'skipped';
  typedAddress?: string;
}

export interface EmergencyCase {
  /** Auto-generated on client before submission */
  caseId: string;
  severity: Severity;
  location?: GeolocationCapture;
  patient: {
    name: string;
    age: number | '';
    sex: 'male' | 'female' | 'other' | '';
    contactPhone: string;
    reportedBy: 'patient' | 'family' | 'bystander' | '';
  };
  symptoms: string[];        // selected chips
  customSymptom: string;     // free-text addition
  conscious: boolean | null;
  breathingNormally: boolean | null;
  allergies: string;
  submittedAt: string;       // ISO
}

export type CaseStatus =
  | 'received'
  | 'reviewing'
  | 'ambulance_assigned'
  | 'on_the_way'
  | 'arrived';

export interface CaseStatusUpdate {
  caseId: string;
  status: CaseStatus;
  updatedAt: string;
  estimatedArrivalMins?: number;
}

export interface SubmitResult {
  ok: boolean;
  caseId: string;
  caseCode: string;    // human-readable, e.g. "EM-4F8K2"
  savedOffline?: boolean;
  error?: string;
}

/* ─── Helpers ──────────────────────────────────────────────────────────────── */

const OFFLINE_QUEUE_KEY = 'aims-em-offline-queue';

/** Generate a 5-character alphanumeric case code like "4F8K2" */
function makeCode(): string {
  return Math.random().toString(36).toUpperCase().slice(2, 7);
}

/** Generate a stable UUID-like case ID */
export function newCaseId(): string {
  return `em-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function saveOffline(c: EmergencyCase): void {
  try {
    const stored = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const queue: EmergencyCase[] = stored ? JSON.parse(stored) : [];
    // Deduplicate by caseId
    if (!queue.some(q => q.caseId === c.caseId)) queue.push(c);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // localStorage quota or parse error — silently ignore
  }
}

function removeOffline(caseId: string): void {
  try {
    const stored = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!stored) return;
    const queue: EmergencyCase[] = JSON.parse(stored);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue.filter(q => q.caseId !== caseId)));
  } catch {}
}

export function getPendingOfflineCases(): EmergencyCase[] {
  try {
    const stored = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

/* ─── Mock network check ───────────────────────────────────────────────────── */

async function isNetworkUp(): Promise<boolean> {
  if (!navigator.onLine) return false;
  // In the mock we just return true; replace with a real health-check in prod
  return true;
}

/* ─── Service functions ────────────────────────────────────────────────────── */

/**
 * Submit a new emergency case to the backend.
 * Falls back to localStorage if the network is down.
 */
export async function submitEmergencyCase(
  caseData: EmergencyCase,
): Promise<SubmitResult> {
  const caseCode = `EM-${makeCode()}`;

  const online = await isNetworkUp();
  if (!online) {
    saveOffline(caseData);
    return {
      ok: false,
      caseId: caseData.caseId,
      caseCode,
      savedOffline: true,
      error: 'No network connection. Your case has been saved and will be sent automatically.',
    };
  }

  // ── Mock API call (replace with real fetch when backend is ready) ──────────
  await new Promise(r => setTimeout(r, 900)); // simulate ~900 ms latency

  // 5% chance of simulated failure for testing the offline path
  if (Math.random() < 0.05) {
    saveOffline(caseData);
    return {
      ok: false,
      caseId: caseData.caseId,
      caseCode,
      savedOffline: true,
      error: 'Server error. Your case has been saved and will be retried.',
    };
  }

  // Success
  return { ok: true, caseId: caseData.caseId, caseCode };
}

/**
 * Retry all offline-queued cases.
 * Call this on app start, on window focus, or on navigator.onLine change.
 */
export async function retryPendingCases(): Promise<void> {
  const queue = getPendingOfflineCases();
  if (queue.length === 0) return;

  for (const c of queue) {
    try {
      const result = await submitEmergencyCase(c);
      if (result.ok) {
        removeOffline(c.caseId);
        console.info(`[emergencyService] Offline case ${c.caseId} submitted successfully.`);
      }
    } catch {
      // Will retry next cycle
    }
  }
}

/**
 * Poll for status updates on a case.
 * Returns a mock status progression for demo; replace with real SSE / polling.
 */
export async function getCaseStatus(caseId: string): Promise<CaseStatusUpdate> {
  await new Promise(r => setTimeout(r, 400));

  // For demo: advance status based on time since submission
  const idParts = caseId.split('-');
  const submittedTs = idParts[1] ? parseInt(idParts[1], 10) : Date.now();
  const ageSeconds = (Date.now() - submittedTs) / 1000;

  let status: CaseStatus = 'received';
  let eta: number | undefined;

  if (ageSeconds > 60) { status = 'arrived'; eta = 0; }
  else if (ageSeconds > 45) { status = 'on_the_way'; eta = 2; }
  else if (ageSeconds > 30) { status = 'ambulance_assigned'; eta = 7; }
  else if (ageSeconds > 10) { status = 'reviewing'; }

  return {
    caseId,
    status,
    updatedAt: new Date().toISOString(),
    estimatedArrivalMins: eta,
  };
}

/** Build a shareable link for a case (family share) */
export function buildShareLink(caseCode: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  return `${base}/track/${caseCode}`;
}
