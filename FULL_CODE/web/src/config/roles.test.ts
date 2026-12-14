import { describe, expect, it } from 'vitest';
import { canAccessTab, getTabForPath } from './roles';

describe('staff route access mapping', () => {
  it('maps patient detail routes to the Patients tab', () => {
    expect(getTabForPath('/staff/patients/visit-123')).toBe('patients');
    expect(canAccessTab('Nurse', getTabForPath('/staff/patients/visit-123'))).toBe(true);
  });

  it('keeps admin tabs out of the Nurse role', () => {
    for (const route of ['/staff/metrics', '/staff/analytics', '/staff/audit-log', '/staff/settings']) {
      expect(canAccessTab('Nurse', getTabForPath(route))).toBe(false);
    }
  });
});
