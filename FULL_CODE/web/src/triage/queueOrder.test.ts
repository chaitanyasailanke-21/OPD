import { describe, expect, it } from 'vitest';
import { DEFAULT_WAIT_CAPS, sortFairQueue, validateWaitCaps, waitCapMinutes } from './queueOrder';

describe('fair queue ordering', () => {
  it('uses the specified caps and keeps Level 1 first', () => {
    expect([1, 2, 3, 4, 5].map(level => waitCapMinutes(level))).toEqual([0, 10, 30, 60, 60]);
    const now = Date.parse('2026-12-13T10:00:00Z');
    const rows = [
      { id: 'l5', level: 5, created_at: new Date(now - 70 * 60_000).toISOString() },
      { id: 'l3', level: 3, created_at: new Date(now - 50 * 60_000).toISOString() },
      ...Array.from({ length: 10 }, (_, i) => ({ id: `l2-${i}`, level: 2, created_at: new Date(now - (40 - i * 2) * 60_000).toISOString() })),
      { id: 'l1', level: 1, created_at: new Date(now - 1_000).toISOString() },
    ];
    const ordered = sortFairQueue(rows, now);
    expect(ordered[0].id).toBe('l1');
    expect(ordered[1].id).toBe('l2-0'); // oldest overdue deadline first
    expect(ordered.findIndex(row => row.id === 'l5')).toBeGreaterThan(ordered.findIndex(row => row.id === 'l2-9'));
  });

  it('calls an early Level 5 by minute 60 after ten Level 2 arrivals when two doctors have capacity', () => {
    const epoch = Date.parse('2026-12-13T10:00:00Z');
    const arrivals = [
      { id: 'level-5', level: 5, at: 0 },
      ...Array.from({ length: 10 }, (_, i) => ({ id: `level-2-${i}`, level: 2, at: 1 + i * 2 })),
    ];
    const waiting: Array<{ id: string; level: number; created_at: string }> = [];
    const nextFree = [10, 10]; // both doctors occupied until minute 10
    let level5CalledAt: number | null = null;
    for (let minute = 0; minute <= 60; minute += 1) {
      for (const arrival of arrivals.filter(item => item.at === minute)) waiting.push({ id: arrival.id, level: arrival.level, created_at: new Date(epoch + minute * 60_000).toISOString() });
      for (let doctor = 0; doctor < nextFree.length; doctor += 1) {
        if (nextFree[doctor] > minute || waiting.length === 0) continue;
        const selected = sortFairQueue(waiting, epoch + minute * 60_000)[0];
        waiting.splice(waiting.findIndex(item => item.id === selected.id), 1);
        if (selected.id === 'level-5') level5CalledAt = minute;
        nextFree[doctor] = minute + 10;
      }
    }
    expect(level5CalledAt).not.toBeNull();
    expect(level5CalledAt).toBeLessThanOrEqual(60);
  });

  it('rejects admin wait caps above 60 minutes', () => {
    expect(validateWaitCaps(DEFAULT_WAIT_CAPS)).toBe(true);
    expect(validateWaitCaps({ ...DEFAULT_WAIT_CAPS, level3: 61 })).toBe(false);
  });
});
