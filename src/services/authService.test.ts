import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_STAFF_ACCOUNTS,
  PreviewAuthService,
} from '../server/previewAuthPlugin.ts';
import {
  canAccessTab,
  getDefaultRouteForRole,
  ROLE_ALLOWED_TABS,
  STAFF_ROLES,
} from '../config/roles.ts';

test('login succeeds with valid demo staff credentials and returns a valid session token', () => {
  const auth = new PreviewAuthService({ demoMode: true, secret: 'test-secret-key' });
  const doctor = DEMO_STAFF_ACCOUNTS.find(a => a.role === 'Doctor');
  assert.ok(doctor);

  const result = auth.login(doctor.email, doctor.password);
  assert.equal(result.status, 200);
  assert.ok(result.token);
  assert.equal((result.body.user as { role: string }).role, 'Doctor');

  const me = auth.getMe(result.token);
  assert.equal(me.status, 200);
  assert.equal((me.body as { email: string }).email, doctor.email);
});

test('wrong password decrements attempts and locks account for 10 minutes after 5 failed attempts', () => {
  const auth = new PreviewAuthService({ demoMode: true, secret: 'test-secret-key' });
  const nurse = DEMO_STAFF_ACCOUNTS.find(a => a.role === 'Nurse');
  assert.ok(nurse);

  const t0 = 1_700_000_000_000;
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = auth.login(nurse.email, 'WrongPassword!', t0 + attempt * 1000);
    assert.equal(res.status, 401);
    assert.match(String(res.body.detail), new RegExp(`${5 - attempt} attempt`));
  }

  // 5th failed attempt triggers 423 lockout
  const fifth = auth.login(nurse.email, 'WrongPassword!', t0 + 5000);
  assert.equal(fifth.status, 423);
  assert.match(String(fifth.body.detail), /locked for 10 minutes/i);

  // Even the correct password is rejected during the 10-minute lockout window
  const duringLockout = auth.login(nurse.email, nurse.password, t0 + 5 * 60 * 1000);
  assert.equal(duringLockout.status, 423);

  // After 10 minutes pass, login succeeds again
  const afterLockout = auth.login(nurse.email, nurse.password, t0 + 10 * 60 * 1000 + 6000);
  assert.equal(afterLockout.status, 200);
  assert.ok(afterLockout.token);
});

test('changePassword updates credentials and rejects the previous password', () => {
  const auth = new PreviewAuthService({ demoMode: true, secret: 'test-secret-key' });
  const desk = DEMO_STAFF_ACCOUNTS.find(a => a.role === 'Emergency Desk');
  assert.ok(desk);

  const loginRes = auth.login(desk.email, desk.password);
  assert.equal(loginRes.status, 200);

  const badChange = auth.changePassword(loginRes.token, 'WrongCurrent!', 'NewSecure@123');
  assert.equal(badChange.status, 400);

  const okChange = auth.changePassword(loginRes.token, desk.password, 'NewSecure@123');
  assert.equal(okChange.status, 200);

  const oldPwLogin = auth.login(desk.email, desk.password);
  assert.equal(oldPwLogin.status, 401);

  const newPwLogin = auth.login(desk.email, 'NewSecure@123');
  assert.equal(newPwLogin.status, 200);
});

test('DEMO_MODE=false hides demo accounts and prevents demo credentials from being seeded', () => {
  const auth = new PreviewAuthService({ demoMode: false, secret: 'test-secret-key' });
  const demoInfo = auth.getDemoAccounts();
  assert.equal(demoInfo.demo_mode, false);
  assert.equal(demoInfo.accounts.length, 0);

  const admin = DEMO_STAFF_ACCOUNTS.find(a => a.role === 'Admin')!;
  const loginRes = auth.login(admin.email, admin.password);
  assert.equal(loginRes.status, 401);
});

test('role-based menu and route scoping enforces Clinical and Operational permissions across all 6 roles', () => {
  assert.equal(STAFF_ROLES.length, 6);

  // Admin can access audit-log and settings
  assert.equal(canAccessTab('Admin', 'audit-log'), true);
  assert.equal(canAccessTab('Admin', 'settings'), true);

  // Clinical & operational roles cannot access Admin-only audit-log or settings
  for (const role of ['Emergency Desk', 'Doctor', 'Nurse', 'Bed Manager', 'Lab Technician'] as const) {
    assert.equal(canAccessTab(role, 'audit-log'), false, `${role} must not access audit-log`);
    assert.equal(canAccessTab(role, 'settings'), false, `${role} must not access settings`);
  }

  // Lab Technician is scoped strictly to lab-workflow, queues, and alerts with /staff/lab-workflow default
  assert.deepEqual(ROLE_ALLOWED_TABS['Lab Technician'], ['queues', 'lab-workflow', 'alerts']);
  assert.equal(canAccessTab('Lab Technician', 'bed-board'), false);
  assert.equal(canAccessTab('Lab Technician', 'patients'), false);
  assert.equal(getDefaultRouteForRole('Lab Technician'), '/staff/lab-workflow');

  // Bed Manager has bed-board/bed-finder/transfers/analytics, not triage or lab-workflow
  assert.equal(canAccessTab('Bed Manager', 'bed-board'), true);
  assert.equal(canAccessTab('Bed Manager', 'triage'), false);
  assert.equal(canAccessTab('Bed Manager', 'lab-workflow'), false);

  // Emergency Desk has triage, patients, queues, transfers, alerts, not bed-board or analytics
  assert.equal(canAccessTab('Emergency Desk', 'triage'), true);
  assert.equal(canAccessTab('Emergency Desk', 'patients'), true);
  assert.equal(canAccessTab('Emergency Desk', 'bed-board'), false);
  assert.equal(getDefaultRouteForRole('Emergency Desk'), '/staff');
});
