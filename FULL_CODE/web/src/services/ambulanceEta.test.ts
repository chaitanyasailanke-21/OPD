import { describe, expect, it } from 'vitest';
import { calcEta } from './ambulanceEta';

describe('consent-location ETA estimates', () => {
  it('returns zero distance and ETA at the hospital point', () => {
    expect(calcEta(17.4231, 78.5036, 17.4231, 78.5036)).toEqual({ distanceKm: 0, etaMinutes: 0 });
  });

  it('keeps the distance the same and lowers the estimate for a faster mode', () => {
    const walking = calcEta(17.43, 78.51, 17.4231, 78.5036, 4);
    const cab = calcEta(17.43, 78.51, 17.4231, 78.5036, 25);
    expect(walking.distanceKm).toBe(cab.distanceKm);
    expect(walking.etaMinutes).toBeGreaterThan(cab.etaMinutes);
  });
});
