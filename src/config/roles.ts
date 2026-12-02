import type { C4Role, UserRole } from '../types';

export const STAFF_ROLES: readonly UserRole[] = [
  'Emergency Desk',
  'Doctor',
  'Nurse',
  'Bed Manager',
  'Lab Technician',
  'Admin',
];

export const C4_ROLES: readonly C4Role[] = [
  'Patient',
  'Caregiver',
  'Nurse',
  'Doctor',
  'Care coordinator',
  'Health worker (ASHA/ANM)',
  'Admin',
];

export const ALL_USER_ROLES: readonly UserRole[] = [
  'Patient',
  'Caregiver',
  'Nurse',
  'Doctor',
  'Care coordinator',
  'Health worker (ASHA/ANM)',
  'Admin',
  'Emergency Desk',
  'Bed Manager',
  'Lab Technician',
];

export const ROUTE_TO_TAB: Record<string, string> = {
  '/portal/patient': 'patient-portal',
  '/portal/caregiver': 'caregiver-portal',
  '/portal/health-worker': 'health-worker-portal',
  '/staff': 'overview',
  '/staff/': 'overview',
  '/staff/patients': 'patients',
  '/staff/triage': 'triage',
  '/staff/doctor': 'doctor-console',
  '/staff/care-coordinator': 'care-coordinator',
  '/staff/bed-board': 'bed-board',
  '/staff/bed-finder': 'bed-finder',
  '/staff/partner-hospitals': 'partner-hospitals',
  '/staff/queues': 'queues',
  '/staff/lab-workflow': 'lab-workflow',
  '/staff/transfers': 'transfers',
  '/staff/alerts': 'alerts',
  '/staff/analytics': 'analytics',
  '/staff/admin-users': 'admin-users',
  '/staff/model-monitor': 'model-monitor',
  '/staff/rules': 'rules',
  '/staff/audit-log': 'audit-log',
  '/staff/settings': 'settings',
};

/**
 * Clinical, operational & C4 scoped tab permissions per role.
 * Preserves existing staff role expectations while enforcing all 7 C4 role boundaries.
 */
export const ROLE_ALLOWED_TABS: Record<UserRole, readonly string[]> = {
  Patient: ['patient-portal'],
  Caregiver: ['caregiver-portal'],
  'Health worker (ASHA/ANM)': ['health-worker-portal'],
  'Care coordinator': ['care-coordinator', 'alerts'],
  Admin: [
    'overview',
    'patients',
    'triage',
    'doctor-console',
    'care-coordinator',
    'bed-board',
    'bed-finder',
    'partner-hospitals',
    'queues',
    'lab-workflow',
    'transfers',
    'alerts',
    'analytics',
    'admin-users',
    'model-monitor',
    'rules',
    'audit-log',
    'settings',
  ],
  Doctor: [
    'overview',
    'doctor-console',
    'patients',
    'triage',
    'bed-board',
    'bed-finder',
    'partner-hospitals',
    'queues',
    'lab-workflow',
    'transfers',
    'alerts',
    'analytics',
    'rules',
  ],
  Nurse: [
    'overview',
    'patients',
    'triage',
    'bed-board',
    'bed-finder',
    'partner-hospitals',
    'queues',
    'lab-workflow',
    'transfers',
    'alerts',
    'rules',
  ],
  'Emergency Desk': [
    'overview',
    'patients',
    'triage',
    'queues',
    'transfers',
    'alerts',
  ],
  'Bed Manager': [
    'overview',
    'bed-board',
    'bed-finder',
    'partner-hospitals',
    'transfers',
    'alerts',
    'analytics',
  ],
  'Lab Technician': [
    'queues',
    'lab-workflow',
    'alerts',
  ],
};

export const ROLE_DEFAULT_ROUTE: Record<UserRole, string> = {
  Patient: '/portal/patient',
  Caregiver: '/portal/caregiver',
  'Health worker (ASHA/ANM)': '/portal/health-worker',
  'Care coordinator': '/staff/care-coordinator',
  Admin: '/staff',
  Doctor: '/staff/doctor',
  Nurse: '/staff/triage',
  'Emergency Desk': '/staff',
  'Bed Manager': '/staff',
  'Lab Technician': '/staff/lab-workflow',
};

export function canAccessTab(role: UserRole | undefined | null, tabId: string): boolean {
  if (!role) return false;
  const allowed = ROLE_ALLOWED_TABS[role];
  return Array.isArray(allowed) ? allowed.includes(tabId) : false;
}

export function getDefaultRouteForRole(role: UserRole | undefined | null): string {
  if (!role) return '/staff/login';
  return ROLE_DEFAULT_ROUTE[role] ?? '/staff';
}

export function getTabForPath(pathname: string): string {
  return ROUTE_TO_TAB[pathname] ?? 'overview';
}
