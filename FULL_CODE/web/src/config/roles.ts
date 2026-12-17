/**
 * roles.ts — W1 access control.
 * Only Nurse and Admin exist. All other roles have been removed.
 */
import type { UserRole } from '../types';

export const STAFF_ROLES: readonly UserRole[] = ['Nurse', 'Admin'];

export const ROUTE_TO_TAB: Record<string, string> = {
  '/staff':                   'triage',
  '/staff/patients':          'patients',
  '/staff/logs':              'logs',
  '/staff/transfers':         'transfers',
  '/staff/triage':            'triage',
  '/staff/replay':            'replay',
  '/staff/bed-board':         'bed-board',
  '/staff/queues':            'queues',
  '/staff/alerts':            'alerts',
  '/staff/ambulances':        'ambulances',
  '/staff/analytics':         'analytics',
  '/staff/metrics':           'metrics',
  '/staff/rules':             'rules',
  '/staff/audit-log':         'audit-log',
  '/staff/settings':          'settings',
  '/staff/bed-setup':         'settings',
};

export const ROLE_ALLOWED_TABS: Record<UserRole, readonly string[]> = {
  Nurse: ['triage', 'replay', 'queues', 'bed-board', 'alerts', 'ambulances', 'transfers', 'patients', 'logs', 'rules'],
  Admin: ['triage', 'replay', 'queues', 'bed-board', 'alerts', 'ambulances', 'transfers', 'patients', 'logs', 'rules', 'metrics', 'analytics', 'audit-log', 'settings'],
};

export const ROLE_DEFAULT_ROUTE: Record<UserRole, string> = {
  Nurse: '/staff/triage',
  Admin: '/staff/triage',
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
  const exact = ROUTE_TO_TAB[pathname];
  if (exact) return exact;
  const parent = Object.keys(ROUTE_TO_TAB)
    .filter(route => pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  if (parent) return ROUTE_TO_TAB[parent];
  return pathname === '/staff' ? 'triage' : 'overview';
}
