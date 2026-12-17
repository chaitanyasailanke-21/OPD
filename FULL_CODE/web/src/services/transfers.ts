export interface TransferPriorityRow {
  triage_level: number;
  created_at: string;
  status: string;
}

/** The UI supplies OPD- automatically; accept the existing letter/number suffix. */
export function normalizeVisitSuffix(value: string): string {
  return value.trim().toUpperCase().replace(/^OPD-/, '').replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/** Triage Level 1 is most urgent; older requests break ties within a level. */
export function sortTransferQueue<T extends TransferPriorityRow>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const queueGroup = (status: string) => status === 'pending_review' || status === 'accepted' ? 0 : status === 'in_transit' ? 1 : 2;
    return queueGroup(a.status) - queueGroup(b.status)
      || a.triage_level - b.triage_level
      || Date.parse(a.created_at) - Date.parse(b.created_at);
  });
}
