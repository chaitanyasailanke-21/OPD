export type QueueStage = 'on_the_way' | 'waiting' | 'called' | 'with_doctor' | 'in_bed' | 'completed' | 'left';
export interface QueueVisit { id: string; created_at: string; level: string | number | null }
export interface QueueWaitCaps { level2: number; level3: number; level4And5: number }
export const DEFAULT_WAIT_CAPS: QueueWaitCaps = { level2: 10, level3: 30, level4And5: 60 };
export function validateWaitCaps(caps: QueueWaitCaps): boolean {
  return [caps.level2, caps.level3, caps.level4And5].every(value => Number.isInteger(value) && value >= 1 && value <= 60);
}

export const QUEUE_STAGES: Array<{ id: QueueStage; label: string }> = [
  { id: 'on_the_way', label: 'On the way' }, { id: 'waiting', label: 'Waiting' },
  { id: 'called', label: 'Called' }, { id: 'with_doctor', label: 'With doctor' },
  { id: 'in_bed', label: 'In bed' }, { id: 'completed', label: 'Completed' }, { id: 'left', label: 'Left' },
];

export function queueLevel(level: QueueVisit['level']): number {
  if (String(level).toUpperCase() === 'ABSTAIN') return 2;
  const parsed = Number(level);
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 5 ? parsed : 5;
}

export function waitCapMinutes(level: QueueVisit['level'], caps: QueueWaitCaps = DEFAULT_WAIT_CAPS): number {
  const n = queueLevel(level);
  return n === 1 ? 0 : n === 2 ? caps.level2 : n === 3 ? caps.level3 : caps.level4And5;
}

export function queueDeadline(visit: QueueVisit, caps: QueueWaitCaps = DEFAULT_WAIT_CAPS): number {
  return new Date(visit.created_at).getTime() + waitCapMinutes(visit.level, caps) * 60_000;
}

export function sortFairQueue<T extends QueueVisit>(visits: readonly T[], now = Date.now(), caps: QueueWaitCaps = DEFAULT_WAIT_CAPS): T[] {
  return [...visits].sort((a, b) => {
    const la = queueLevel(a.level), lb = queueLevel(b.level);
    if (la === 1 || lb === 1) return la - lb || Date.parse(a.created_at) - Date.parse(b.created_at);
    const da = queueDeadline(a, caps), db = queueDeadline(b, caps);
    const overdueA = da <= now, overdueB = db <= now;
    if (overdueA !== overdueB) return overdueA ? -1 : 1;
    if (overdueA && overdueB && da !== db) return da - db;
    return la - lb || Date.parse(a.created_at) - Date.parse(b.created_at);
  });
}
