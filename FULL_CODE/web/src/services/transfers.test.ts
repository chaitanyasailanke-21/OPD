import { describe, expect, it } from 'vitest';
import { normalizeVisitSuffix, sortTransferQueue } from './transfers';

describe('transfer queue helpers', () => {
  it('accepts the visit suffix while the screen supplies the OPD prefix', () => {
    expect(normalizeVisitSuffix(' 12345678 ')).toBe('12345678');
    expect(normalizeVisitSuffix('OPD-12345678')).toBe('12345678');
    expect(normalizeVisitSuffix('12AB')).toBe('12AB');
  });

  it('orders active transfers by triage urgency and then arrival time', () => {
    const rows = [
      { reference_no: 'later-L1', triage_level: 1, created_at: '2026-12-16T10:10:00Z', status: 'pending_review' },
      { reference_no: 'L2', triage_level: 2, created_at: '2026-12-16T10:00:00Z', status: 'accepted' },
      { reference_no: 'earlier-L1', triage_level: 1, created_at: '2026-12-16T10:00:00Z', status: 'pending_review' },
      { reference_no: 'closed', triage_level: 1, created_at: '2026-12-16T09:00:00Z', status: 'completed' },
    ];
    expect(sortTransferQueue(rows).map(row => row.reference_no)).toEqual(['earlier-L1', 'later-L1', 'L2', 'closed']);
  });
});
