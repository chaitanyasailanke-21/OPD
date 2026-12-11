/**
 * roles.ts — W1 access control.
 * Only Nurse and Admin exist. All other roles have been removed.
 */
import type { UserRole } from '../types';

export const STAFF_ROLES: readonly UserRole[] = ['Nurse', 'Admin'];

export const ROUTE_TO_TAB: Record<string, string> = {
  '/staff':                   'overview',
  '/staff/ambulances':        'ambulances',
  '/staff/triage-assistant':  'triage-assistant',
  '/staff/':                  'overview',
  '/staff/patients':          'patients',
  '/staff/triage':            'triage',
  '/staff/bed-board':         'bed-board',
  '/staff/bed-finder':        'bed-finder',
  '/staff/partner-hospitals': 'partner-hospitals',
  '/staff/queues':            'queues',
  '/staff/lab-workflow':      'lab-workflow',
  '/staff/transfers':         'transfers',
  '/staff/alerts':            'alerts',
  '/staff/analytics':         'analytics',
  '/staff/admin-users':       'admin-users',
  '/staff/model-monitor':     'model-monitor',
  '/staff/rules':             'rules',
  '/staff/audit-log':         'audit-log',
  '/staff/settings':          'settings',
};

export const ROLE_ALLOWED_TABS: Record<UserRole, readonly string[]> = {
  Nurse: [
    'overview', 'ambulances', 'triage-assistant', 'patients', 'triage', 'bed-board', 'bed-finder',
    'partner-hospitals', 'queues', 'lab-workflow', 'transfers', 'alerts', 'rules',
  ],
  Admin: [
    'overview', 'ambulances', 'triage-assistant', 'patients', 'triage', 'bed-board', 'bed-finder',
    'partner-hospitals', 'queues', 'lab-workflow', 'transfers', 'alerts',
    'analytics', 'admin-users', 'model-monitor', 'rules', 'audit-log', 'settings',
  ],
};

export const ROLE_DEFAULT_ROUTE: Record<UserRole, string> = {
  Nurse: '/staff/triage',
  Admin: '/staff',
};

export function canAccessTab(role: UserRole | undefined | null, tabId: string): boolean {
  if (!role) return false;
  return (ROLE_ALLOWED_TABS[role] ?? []).includes(tabId);
}

export function getDefaultRouteForRole(role: UserRole | undefined | null): string {
  if (!role) return '/staff/login';
  return ROLE_DEFAULT_ROUTE[role] ?? '/staff';
}

export function getTabForPath(pathname: string): string {
  return ROUTE_TO_TAB[pathname] ?? 'overview';
}