import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import type { UserRole, AuthUser } from '../types';
import { supabase } from '../lib/supabase';

export type LogoutReason = 'manual' | 'idle';

const IDLE_MS = 10 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const FAILURE_KEY = 'gh-login-failures';

function readLoginThrottle() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAILURE_KEY) ?? '{}') as { count?: number; until?: number };
    if (saved.until && saved.until > Date.now()) return { failedAttempts: 0, lockoutUntil: saved.until };
    return { failedAttempts: Math.max(0, Math.min(MAX_ATTEMPTS - 1, saved.count ?? 0)), lockoutUntil: null };
  } catch {
    return { failedAttempts: 0, lockoutUntil: null };
  }
}

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signedOutMessage: string | null;
  idleWarningSeconds: number | null;
  lockoutUntil: number | null;
  failedAttempts: number;
  login: (staffId: string, password: string) => Promise<void>;
  logout: (reason?: LogoutReason) => void;
  staySignedIn: () => void;
  clearSignedOutMessage: () => void;
  recordFailedAttempt: () => void;
  clearLockout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function userFromSession(session: Session | null): AuthUser | null {
  if (!session) return null;
  const claim = String(session.user.app_metadata?.role ?? '').toLowerCase();
  if (claim !== 'nurse' && claim !== 'admin') return null;
  const role: UserRole = claim === 'admin' ? 'Admin' : 'Nurse';
  const id = session.user.user_metadata?.staff_id || session.user.email?.split('@')[0] || role;
  return {
    id: session.user.id,
    name: String(id),
    email: session.user.email ?? '',
    role,
    active: true,
    authSource: 'supabase',
  };
}

function clearCachedAppData() {
  for (const storage of [sessionStorage, localStorage]) {
    for (const key of Object.keys(storage)) {
      if (key.startsWith('gh-cache:') || key.startsWith('c5-cache:')) storage.removeItem(key);
    }
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [signedOutMessage, setSignedOutMessage] = useState<string | null>(null);
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(() => readLoginThrottle().lockoutUntil);
  const [failedAttempts, setFailedAttempts] = useState(() => readLoginThrottle().failedAttempts);
  const idleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const restored = userFromSession(data.session);
      setUser(restored);
      if (data.session && !restored) setTimeout(() => { void supabase?.auth.signOut(); }, 0);
      setIsLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const restored = userFromSession(session);
      setUser(restored);
      if (session && !restored) setTimeout(() => { void supabase?.auth.signOut(); }, 0);
      setIsLoading(false);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const clearIdle = useCallback(() => {
    if (idleRef.current) clearTimeout(idleRef.current);
    if (warnRef.current) clearInterval(warnRef.current);
    setIdleWarningSeconds(null);
  }, []);

  const resetIdle = useCallback(() => {
    clearIdle();
    if (!user) return;
    idleRef.current = setTimeout(() => {
      let seconds = 60;
      setIdleWarningSeconds(seconds);
      warnRef.current = setInterval(() => {
        seconds -= 1;
        setIdleWarningSeconds(seconds);
        if (seconds <= 0) {
          clearIdle();
          void supabase?.auth.signOut();
          clearCachedAppData();
          setUser(null);
          setSignedOutMessage('Signed out after 10 minutes of inactivity.');
        }
      }, 1000);
    }, IDLE_MS - 60_000);
  }, [clearIdle, user]);

  const staySignedIn = useCallback(() => {
    setIdleWarningSeconds(null);
    resetIdle();
  }, [resetIdle]);

  useEffect(() => {
    if (!user) return;
    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll', 'touchstart'] as const;
    const handler = () => resetIdle();
    events.forEach(event => window.addEventListener(event, handler, { passive: true }));
    resetIdle();
    return () => {
      events.forEach(event => window.removeEventListener(event, handler));
      clearIdle();
    };
  }, [user, resetIdle, clearIdle]);

  const login = useCallback(async (staffId: string, password: string) => {
    if (lockoutUntil && Date.now() < lockoutUntil) throw new Error('LOCKED');
    if (!supabase) throw new Error('WRONG_CREDENTIALS');
    const client = supabase;
    const normalizedId = staffId.trim().toLowerCase();
    const writeLoginAudit = async (action: 'login_success' | 'login_failure', actor?: string) => {
      try {
        await client.from('audit_log').insert({ actor, actor_name: normalizedId, action, target: 'staff-login', details: null });
      } catch { /* Auth must not disclose or depend on audit write failures. */ }
    };
    let data: Awaited<ReturnType<typeof client.auth.signInWithPassword>>['data'];
    let error: Awaited<ReturnType<typeof client.auth.signInWithPassword>>['error'];
    try {
      ({ data, error } = await client.auth.signInWithPassword({
        email: `${normalizedId}@staff.triageiq.test`,
        password,
      }));
    } catch {
      await writeLoginAudit('login_failure');
      throw new Error('WRONG_CREDENTIALS');
    }
    if (error || !data.session) {
      await writeLoginAudit('login_failure');
      throw new Error('WRONG_CREDENTIALS');
    }
    const signedIn = userFromSession(data.session);
    if (!signedIn) {
      await writeLoginAudit('login_failure');
      await client.auth.signOut();
      throw new Error('WRONG_CREDENTIALS');
    }
    await writeLoginAudit('login_success', data.session.user.id);
    setUser(signedIn);
    setFailedAttempts(0);
    setLockoutUntil(null);
    clearSignedOutMessage();
    localStorage.removeItem(FAILURE_KEY);
  }, [lockoutUntil]);

  const recordFailedAttempt = useCallback(() => {
    const next = failedAttempts + 1;
    if (next >= MAX_ATTEMPTS) {
      const until = Date.now() + LOCKOUT_MS;
      setLockoutUntil(until);
      setFailedAttempts(0);
      localStorage.setItem(FAILURE_KEY, JSON.stringify({ count: 0, until }));
      return;
    }
    setFailedAttempts(next);
    localStorage.setItem(FAILURE_KEY, JSON.stringify({ count: next }));
  }, [failedAttempts]);

  const clearLockout = useCallback(() => {
    setLockoutUntil(null);
    setFailedAttempts(0);
    localStorage.removeItem(FAILURE_KEY);
  }, []);

  const logout = useCallback((reason: LogoutReason = 'manual') => {
    clearIdle();
    void supabase?.auth.signOut();
    clearCachedAppData();
    setUser(null);
    setSignedOutMessage(reason === 'idle' ? 'Signed out due to inactivity.' : 'You have been signed out.');
  }, [clearIdle]);

  const clearSignedOutMessage = useCallback(() => setSignedOutMessage(null), []);

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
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

