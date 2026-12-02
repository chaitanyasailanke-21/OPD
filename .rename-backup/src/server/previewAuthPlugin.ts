import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

export const STAFF_ROLES = [
  'Emergency Desk',
  'Doctor',
  'Nurse',
  'Bed Manager',
  'Lab Technician',
  'Admin',
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type PreviewUserRole =
  | StaffRole
  | 'Patient'
  | 'Caregiver'
  | 'Care coordinator'
  | 'Health worker (ASHA/ANM)';

export interface DemoAccountSeed {
  id: string;
  name: string;
  email: string;
  password: string;
  role: PreviewUserRole;
  linkedPatientIds?: string[];
  language?: 'en' | 'hi' | 'te';
}

export const DEMO_STAFF_ACCOUNTS: readonly DemoAccountSeed[] = [
  {
    id: 'usr-demo-emergency',
    name: 'Priya Menon',
    email: 'emergency.desk@aims.demo',
    password: 'Demo@Emergency1',
    role: 'Emergency Desk',
  },
  {
    id: 'usr-demo-doctor',
    name: 'Dr. Vikram Malhotra',
    email: 'doctor@aims.demo',
    password: 'Demo@Doctor1',
    role: 'Doctor',
  },
  {
    id: 'usr-demo-nurse',
    name: 'Nurse Suma Reddy',
    email: 'nurse@aims.demo',
    password: 'Demo@Nurse1',
    role: 'Nurse',
  },
  {
    id: 'usr-demo-bedmgr',
    name: 'Balu Coordinator',
    email: 'bed.manager@aims.demo',
    password: 'Demo@BedMgr1',
    role: 'Bed Manager',
  },
  {
    id: 'usr-demo-lab',
    name: 'Kiran Lab Lead',
    email: 'lab.tech@aims.demo',
    password: 'Demo@LabTech1',
    role: 'Lab Technician',
  },
  {
    id: 'usr-demo-admin',
    name: 'Dr. Ramesh Bose',
    email: 'admin@aims.demo',
    password: 'Demo@Admin1',
    role: 'Admin',
  },
];

export const DEMO_PORTAL_ACCOUNTS: readonly DemoAccountSeed[] = [
  {
    id: 'usr-demo-patient',
    name: 'Asha Kumari (Demo Patient)',
    email: 'patient@aims.demo',
    password: 'Demo@Patient1',
    role: 'Patient',
    linkedPatientIds: ['usr-demo-patient'],
    language: 'en',
  },
  {
    id: 'usr-demo-caregiver',
    name: 'Srinivas Rao (Caregiver)',
    email: 'caregiver@aims.demo',
    password: 'Demo@Caregiver1',
    role: 'Caregiver',
    linkedPatientIds: ['usr-demo-patient'],
    language: 'te',
  },
  {
    id: 'usr-demo-coordinator',
    name: 'Kavitha Nair (Care Coordinator)',
    email: 'coordinator@aims.demo',
    password: 'Demo@Coord1',
    role: 'Care coordinator',
    linkedPatientIds: [],
    language: 'hi',
  },
  {
    id: 'usr-demo-asha',
    name: 'Lakshmi Devi (ASHA Worker)',
    email: 'asha.worker@aims.demo',
    password: 'Demo@Asha1',
    role: 'Health worker (ASHA/ANM)',
    linkedPatientIds: [],
    language: 'te',
  },
];

const AUTH_COOKIE_NAME = 'aims_access_token';
const ACCESS_TOKEN_TTL_SECONDS = 30 * 60;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 10 * 60 * 1000;

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: PreviewUserRole;
  linkedPatientIds: string[];
  language: 'en' | 'hi' | 'te';
  active: boolean;
  passwordHash: string;
  failedAttempts: number;
  lockedUntil: number | null;
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf-8') : input;
  return buf.toString('base64url');
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

export class PreviewAuthService {
  private readonly secret: string;
  private readonly users = new Map<string, StoredUser>();
  private readonly demoMode: boolean;

  constructor(options?: { demoMode?: boolean; secret?: string }) {
    this.demoMode =
      options?.demoMode ??
      (process.env.DEMO_MODE !== 'false' && process.env.VITE_DEMO_MODE !== 'false');
    this.secret =
      options?.secret ||
      process.env.AUTH_SECRET_KEY ||
      crypto.randomBytes(32).toString('hex');

    if (this.demoMode) {
      for (const acct of [...DEMO_STAFF_ACCOUNTS, ...DEMO_PORTAL_ACCOUNTS]) {
        this.users.set(acct.email.toLowerCase(), {
          id: acct.id,
          name: acct.name,
          email: acct.email.toLowerCase(),
          role: acct.role,
          linkedPatientIds: acct.linkedPatientIds ?? [],
          language: acct.language ?? 'en',
          active: true,
          passwordHash: hashPasswordScrypt(acct.password),
          failedAttempts: 0,
          lockedUntil: null,
        });
      }
    }
  }

  isDemoMode(): boolean {
    return this.demoMode;
  }

  getDemoAccounts() {
    if (!this.demoMode) {
      return { demo_mode: false, accounts: [] as DemoAccountSeed[] };
    }
    return {
      demo_mode: true,
      accounts: [...DEMO_STAFF_ACCOUNTS, ...DEMO_PORTAL_ACCOUNTS].map(
        ({ name, email, password, role }) => ({
          name,
          email,
          password,
          role,
        }),
      ),
    };
  }

  private signToken(userId: string, role: PreviewUserRole): string {
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = base64UrlEncode(
      JSON.stringify({
        sub: userId,
        role,
        iat: now,
        exp: now + ACCESS_TOKEN_TTL_SECONDS,
      }),
    );
    const signingInput = `${header}.${payload}`;
    const sig = crypto
      .createHmac('sha256', this.secret)
      .update(signingInput)
      .digest();
    return `${signingInput}.${base64UrlEncode(sig)}`;
  }

  private verifyToken(token: string): { sub: string; role: PreviewUserRole } | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, sigB64] = parts;
    const signingInput = `${header}.${payload}`;
    const expectedSig = crypto
      .createHmac('sha256', this.secret)
      .update(signingInput)
      .digest();
    const actualSig = base64UrlDecode(sigB64);
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    try {
      const parsed = JSON.parse(base64UrlDecode(payload).toString('utf-8')) as {
        sub?: string;
        role?: StaffRole;
        exp?: number;
      };
      if (!parsed.sub || !parsed.role || !parsed.exp) return null;
      if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
      return { sub: parsed.sub, role: parsed.role };
    } catch {
      return null;
    }
  }

  private findUserById(userId: string): StoredUser | undefined {
    for (const user of this.users.values()) {
      if (user.id === userId) return user;
    }
    return undefined;
  }

  login(
    emailInput: string,
    password: string,
    nowMs: number = Date.now(),
  ): {
    status: number;
    body: Record<string, unknown>;
    token?: string;
  } {
    const email = emailInput.trim().toLowerCase();
    const user = this.users.get(email);

    if (!user || !user.active) {
      return {
        status: 401,
        body: { detail: 'Invalid email or password.' },
      };
    }

    if (user.lockedUntil && user.lockedUntil > nowMs) {
      const remainingMins = Math.max(1, Math.ceil((user.lockedUntil - nowMs) / 60000));
      return {
        status: 423,
        body: {
          detail: `Account temporarily locked after repeated failed attempts. Try again in ${remainingMins} minute(s).`,
        },
      };
    }

    if (user.lockedUntil && user.lockedUntil <= nowMs) {
      user.lockedUntil = null;
      user.failedAttempts = 0;
    }

    if (!verifyPasswordScrypt(password, user.passwordHash)) {
      user.failedAttempts += 1;
      if (user.failedAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockedUntil = nowMs + LOCKOUT_MS;
        return {
          status: 423,
          body: {
            detail: `Account locked for 10 minutes after ${MAX_LOGIN_ATTEMPTS} failed attempts.`,
          },
        };
      }
      const remaining = MAX_LOGIN_ATTEMPTS - user.failedAttempts;
      return {
        status: 401,
        body: {
          detail: `Invalid email or password. ${remaining} attempt(s) remaining before temporary lockout.`,
        },
      };
    }

    user.failedAttempts = 0;
    user.lockedUntil = null;
    const token = this.signToken(user.id, user.role);
    return {
      status: 200,
      token,
      body: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          active: user.active,
        },
        message: 'Signed in successfully.',
      },
    };
  }

  getMe(token: string | undefined, nowMs: number = Date.now()) {
    if (!token) {
      return { status: 401, body: { detail: 'Authentication required.' } };
    }
    const claims = this.verifyToken(token);
    if (!claims) {
      return { status: 401, body: { detail: 'Authentication required or session expired.' } };
    }
    const user = this.findUserById(claims.sub);
    if (!user || !user.active) {
      return { status: 401, body: { detail: 'Account is inactive or not found.' } };
    }
    if (user.lockedUntil && user.lockedUntil > nowMs) {
      return { status: 423, body: { detail: 'Account is temporarily locked.' } };
    }
    return {
      status: 200,
      body: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        active: user.active,
      },
    };
  }

  changePassword(
    token: string | undefined,
    currentPassword: string,
    newPassword: string,
  ): { status: number; body: Record<string, unknown> } {
    if (!token) {
      return { status: 401, body: { detail: 'Authentication required.' } };
    }
    const claims = this.verifyToken(token);
    if (!claims) {
      return { status: 401, body: { detail: 'Authentication required or session expired.' } };
    }
    const user = this.findUserById(claims.sub);
    if (!user || !user.active) {
      return { status: 401, body: { detail: 'Account is inactive or not found.' } };
    }
    if (!verifyPasswordScrypt(currentPassword, user.passwordHash)) {
      return { status: 400, body: { detail: 'Current password is incorrect.' } };
    }
    if (!newPassword || newPassword.length < 8) {
      return { status: 400, body: { detail: 'New password must be at least 8 characters.' } };
    }
    user.passwordHash = hashPasswordScrypt(newPassword);
    return { status: 200, body: { message: 'Password updated successfully.' } };
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 64 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8').trim();
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function buildSetCookieHeader(req: IncomingMessage, value: string, maxAge: number): string {
  const isHttps = req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function sendJson(res: ServerResponse, status: number, body: unknown, cookieHeader?: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (cookieHeader) {
    res.setHeader('Set-Cookie', cookieHeader);
  }
  res.end(JSON.stringify(body));
}

function isOriginAllowed(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

export function previewAuthPlugin(): Plugin {
  const authService = new PreviewAuthService();

  return {
    name: 'aims-preview-auth-middleware',
    configureServer(server) {
      server.middlewares.use('/api/auth', async (req, res, next) => {
        const pathname = (req.url || '/').split('?')[0];
        const method = (req.method || 'GET').toUpperCase();

        if (method === 'POST' && !isOriginAllowed(req)) {
          sendJson(res, 403, { detail: 'Cross-origin request rejected.' });
          return;
        }

        const cookies = parseCookies(req.headers.cookie);
        const token = cookies[AUTH_COOKIE_NAME];

        try {
          if (method === 'GET' && pathname === '/demo-accounts') {
            sendJson(res, 200, authService.getDemoAccounts());
            return;
          }

          if (method === 'GET' && pathname === '/me') {
            const result = authService.getMe(token);
            sendJson(res, result.status, result.body);
            return;
          }

          if (method === 'POST' && pathname === '/login') {
            const body = await readJsonBody(req);
            const email = typeof body.email === 'string' ? body.email : '';
            const password = typeof body.password === 'string' ? body.password : '';
            const result = authService.login(email, password);
            const cookie = result.token
              ? buildSetCookieHeader(req, result.token, ACCESS_TOKEN_TTL_SECONDS)
              : undefined;
            sendJson(res, result.status, result.body, cookie);
            return;
          }

          if (method === 'POST' && pathname === '/logout') {
            const clearCookie = buildSetCookieHeader(req, '', 0);
            sendJson(res, 200, { message: 'Signed out successfully.' }, clearCookie);
            return;
          }

          if (method === 'POST' && pathname === '/change-password') {
            const body = await readJsonBody(req);
            const currentPassword =
              typeof body.current_password === 'string' ? body.current_password : '';
            const newPassword =
              typeof body.new_password === 'string' ? body.new_password : '';
            const result = authService.changePassword(token, currentPassword, newPassword);
            sendJson(res, result.status, result.body);
            return;
          }

          next();
        } catch {
          sendJson(res, 400, { detail: 'Invalid JSON request payload.' });
        }
      });
    },
  };
}
