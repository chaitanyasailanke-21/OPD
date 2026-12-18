import { describe, expect, it } from 'vitest';
import { buildTrafficSegments, decodeRoutePolyline } from './trafficRouting';

describe('traffic-aware route rendering', () => {
  it('decodes provider road geometry rather than drawing a direct origin-destination line', () => {
    expect(decodeRoutePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      [38.5, -120.2], [40.7, -120.95], [43.252, -126.453],
    ]);
  });

  it('maps traffic speed intervals to road segments and clamps malformed indexes', () => {
    const points: [number, number][] = [[1, 1], [2, 2], [3, 3], [4, 4]];
    const segments = buildTrafficSegments(points, [
      { endPolylinePointIndex: 1, speed: 'NORMAL' },
      { startPolylinePointIndex: 1, endPolylinePointIndex: 3, speed: 'TRAFFIC_JAM' },
      { startPolylinePointIndex: 90, endPolylinePointIndex: 200, speed: 'SLOW' },
    ]);
    expect(segments).toEqual([
      { points: [[1, 1], [2, 2]], speed: 'NORMAL' },
      { points: [[2, 2], [3, 3], [4, 4]], speed: 'TRAFFIC_JAM' },
    ]);
  });
});
