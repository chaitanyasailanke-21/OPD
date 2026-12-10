/**
 * AuthContext.tsx — local credential auth (no Firebase Auth).
 *
 * Credentials come from Vite env variables set in .env.local:
 *   VITE_NURSE_ID=nurse001        VITE_NURSE_PASSWORD=nurse123
 *   VITE_ADMIN_ID=admin001        VITE_ADMIN_PASSWORD=admin123
 *
 * - 5 failed attempts lock the form for 15 minutes.
 * - Idle sign-out after 10 minutes of inactivity.
 * - Session stored in sessionStorage (cleared on tab close).
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { UserRole, AuthUser } from '../types';

export type LogoutReason = 'manual' | 'idle';

const IDLE_MS          = 10 * 60 * 1000;   // 10 min
const LOCKOUT_MS       = 15 * 60 * 1000;   // 15 min
const MAX_ATTEMPTS     = 5;
const SESSION_KEY      = 'gh-session';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signedOutMessage: string | null;
  idleWarningSeconds: number | null;
  lockoutUntil: number | null;
  failedAttempts: number;
  login: (staffId: string, password: string) => void;
  logout: (reason?: LogoutReason) => void;
  staySignedIn: () => void;
  clearSignedOutMessage: () => void;
  recordFailedAttempt: () => void;
  clearLockout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function restoreSession(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch { return null; }
}

function saveSession(u: AuthUser | null) {
  try {
    if (u) sessionStorage.setItem(SESSION_KEY, JSON.stringify(u));
    else    sessionStorage.removeItem(SESSION_KEY);
  } catch { /* ignore */ }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user,               setUser]               = useState<AuthUser | null>(restoreSession);
  const [signedOutMessage,   setSignedOutMessage]   = useState<string | null>(null);
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null);
  const [lockoutUntil,       setLockoutUntil]       = useState<number | null>(null);
  const [failedAttempts,     setFailedAttempts]     = useState(0);

  const idleRef    = useRef<ReturnType<typeof setTimeout>  | null>(null);
  const warnRef    = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Idle timer ────────────────────────────────────────────────────────────
  const clearIdle = useCallback(() => {
    if (idleRef.current)  clearTimeout(idleRef.current);
    if (warnRef.current)  clearInterval(warnRef.current);
    setIdleWarningSeconds(null);
  }, []);

  const resetIdle = useCallback(() => {
    clearIdle();
    if (!sessionStorage.getItem(SESSION_KEY)) return;
    idleRef.current = setTimeout(() => {
      let secs = 60;
      setIdleWarningSeconds(secs);
      warnRef.current = setInterval(() => {
        secs -= 1;
        setIdleWarningSeconds(secs);
        if (secs <= 0) {
          clearIdle();
          setUser(null);
          saveSession(null);
          setSignedOutMessage('Signed out after 10 minutes of inactivity.');
        }
      }, 1000);
    }, IDLE_MS - 60_000);
  }, [clearIdle]);

  const staySignedIn = useCallback(() => { setIdleWarningSeconds(null); resetIdle(); }, [resetIdle]);

  // Attach idle listeners when logged in
  useEffect(() => {
    if (!user) return;
    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll', 'touchstart'] as const;
    const handler = () => resetIdle();
    events.forEach(e => window.addEventListener(e, handler, { passive: true }));
    resetIdle();
    return () => { events.forEach(e => window.removeEventListener(e, handler)); clearIdle(); };
  }, [user, resetIdle, clearIdle]);

  // ── Login ─────────────────────────────────────────────────────────────────
  const login = useCallback((staffId: string, password: string) => {
    // Lockout check
    if (lockoutUntil && Date.now() < lockoutUntil) {
      const mins = Math.ceil((lockoutUntil - Date.now()) / 60000);
      throw new Error(`Locked for ${mins} more minute${mins > 1 ? 's' : ''}.`);
    }

    const env = import.meta.env;
    const id  = staffId.trim().toLowerCase();

    // Check nurse credential
    const nurseId   = (env.VITE_NURSE_ID   as string | undefined ?? 'nurse').toLowerCase();
    const nursePass = (env.VITE_NURSE_PASSWORD as string | undefined ?? '');
    if (id === nurseId && password === nursePass) {
      const u: AuthUser = { id: 'nurse', name: staffId.trim(), email: `${id}@triageiq.internal`, role: 'Nurse', active: true, authSource: 'preview' };
      setUser(u); saveSession(u); setFailedAttempts(0); setLockoutUntil(null);
      return;
    }

    // Check admin credential
    const adminId   = (env.VITE_ADMIN_ID   as string | undefined ?? 'admin').toLowerCase();
    const adminPass = (env.VITE_ADMIN_PASSWORD as string | undefined ?? '');
    if (id === adminId && password === adminPass) {
      const u: AuthUser = { id: 'admin', name: staffId.trim(), email: `${id}@triageiq.internal`, role: 'Admin', active: true, authSource: 'preview' };
      setUser(u); saveSession(u); setFailedAttempts(0); setLockoutUntil(null);
      return;
    }

    throw new Error('WRONG_CREDENTIALS');
  }, [lockoutUntil]);

  const recordFailedAttempt = useCallback(() => {
    setFailedAttempts(prev => {
      const next = prev + 1;
      if (next >= MAX_ATTEMPTS) { setLockoutUntil(Date.now() + LOCKOUT_MS); return 0; }
      return next;
    });
  }, []);

  const clearLockout = useCallback(() => { setLockoutUntil(null); setFailedAttempts(0); }, []);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback((reason: LogoutReason = 'manual') => {
    clearIdle();
    setUser(null);
    saveSession(null);
    setSignedOutMessage(reason === 'idle' ? 'Signed out due to inactivity.' : 'You have been signed out.');
  }, [clearIdle]);

  const clearSignedOutMessage = useCallback(() => setSignedOutMessage(null), []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading: false,
      signedOutMessage,
      idleWarningSeconds,
      lockoutUntil,
      failedAttempts,
      login,
      logout,
      staySignedIn,
      clearSignedOutMessage,
      recordFailedAttempt,
      clearLockout,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

// Legacy stub — kept so files that still import ROLE_DEMO_PROFILES compile
export const ROLE_DEMO_PROFILES = {} as Record<string, AuthUser>;
