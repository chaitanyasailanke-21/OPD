/**
 * AuthContext.tsx — W1 real Firebase Auth.
 * - Firebase signInWithEmailAndPassword only (no Google, no demo).
 * - Custom claim { role: "nurse" | "admin" } read from ID token.
 * - Idle sign-out after 10 minutes of inactivity.
 * - 5 failed login attempts lock the form for 15 minutes (tracked in this module).
 * - Signed-out users reaching a /staff URL are redirected to /staff/login by ProtectedRoute.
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
import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '../firebase';
import type { UserRole, AuthUser } from '../types';

export type LogoutReason = 'manual' | 'idle';

const IDLE_TIMEOUT_MS    = 10 * 60 * 1000; // 10 min
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 min
const MAX_ATTEMPTS        = 5;

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signedOutMessage: string | null;
  idleWarningSeconds: number | null;
  login: (email: string, password: string) => Promise<void>;
  logout: (reason?: LogoutReason) => Promise<void>;
  staySignedIn: () => void;
  clearSignedOutMessage: () => void;
  // Lockout state (read by login page)
  lockoutUntil: number | null;
  failedAttempts: number;
  recordFailedAttempt: () => void;
  clearLockout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Extract role from Firebase custom claims. Returns null if claim absent. */
async function getRoleFromToken(fbUser: FirebaseUser): Promise<UserRole | null> {
  const token = await fbUser.getIdTokenResult(/* forceRefresh */ false);
  const claim = token.claims['role'] as string | undefined;
  if (claim === 'nurse') return 'Nurse';
  if (claim === 'admin') return 'Admin';
  return null;
}

function fbUserToAuthUser(fbUser: FirebaseUser, role: UserRole): AuthUser {
  return {
    id: fbUser.uid,
    name: fbUser.displayName ?? fbUser.email ?? fbUser.uid,
    email: fbUser.email ?? '',
    role,
    active: true,
    authSource: 'firebase',
  };
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user,              setUser]              = useState<AuthUser | null>(null);
  const [isLoading,         setIsLoading]         = useState(true);
  const [signedOutMessage,  setSignedOutMessage]  = useState<string | null>(null);
  const [idleWarningSeconds,setIdleWarningSeconds]= useState<number | null>(null);
  const [lockoutUntil,      setLockoutUntil]      = useState<number | null>(null);
  const [failedAttempts,    setFailedAttempts]    = useState(0);

  const idleTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Idle timer ────────────────────────────────────────────────────────────
  const clearIdle = useCallback(() => {
    if (idleTimerRef.current)    clearTimeout(idleTimerRef.current);
    if (warningTimerRef.current) clearInterval(warningTimerRef.current);
    setIdleWarningSeconds(null);
  }, []);

  const resetIdle = useCallback(() => {
    clearIdle();
    if (!auth.currentUser) return;
    // Warn 60s before timeout
    idleTimerRef.current = setTimeout(async () => {
      let remaining = 60;
      setIdleWarningSeconds(remaining);
      warningTimerRef.current = setInterval(() => {
        remaining -= 1;
        setIdleWarningSeconds(remaining);
        if (remaining <= 0) {
          clearIdle();
          firebaseSignOut(auth).catch(() => {});
          setUser(null);
          setSignedOutMessage('Signed out due to 10 minutes of inactivity.');
        }
      }, 1000);
    }, IDLE_TIMEOUT_MS - 60_000);
  }, [clearIdle]);

  const staySignedIn = useCallback(() => {
    setIdleWarningSeconds(null);
    resetIdle();
  }, [resetIdle]);

  // ── Firebase auth state listener ──────────────────────────────────────────
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setIsLoading(false);
        clearIdle();
        return;
      }
      const role = await getRoleFromToken(fbUser);
      if (!role) {
        // No valid custom claim — sign them out immediately
        await firebaseSignOut(auth);
        setUser(null);
        setSignedOutMessage('Your account does not have a valid staff role. Contact your administrator.');
        setIsLoading(false);
        clearIdle();
        return;
      }
      setUser(fbUserToAuthUser(fbUser, role));
      setIsLoading(false);
      resetIdle();
    });
    return unsub;
  }, [clearIdle, resetIdle]);

  // ── Idle event listeners ──────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    const events = ['mousemove', 'keydown', 'pointerdown', 'scroll', 'touchstart'];
    const handler = () => resetIdle();
    events.forEach(e => window.addEventListener(e, handler, { passive: true }));
    resetIdle();
    return () => {
      events.forEach(e => window.removeEventListener(e, handler));
      clearIdle();
    };
  }, [user, resetIdle, clearIdle]);

  // ── Login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (email: string, password: string): Promise<void> => {
    // Lockout check
    if (lockoutUntil && Date.now() < lockoutUntil) {
      const mins = Math.ceil((lockoutUntil - Date.now()) / 60000);
      throw new Error(`Account locked. Try again in ${mins} minute${mins > 1 ? 's' : ''}.`);
    }
    await signInWithEmailAndPassword(auth, email, password);
    // Success — clear lockout
    setFailedAttempts(0);
    setLockoutUntil(null);
  }, [lockoutUntil]);

  const recordFailedAttempt = useCallback(() => {
    setFailedAttempts(prev => {
      const next = prev + 1;
      if (next >= MAX_ATTEMPTS) {
        setLockoutUntil(Date.now() + LOCKOUT_DURATION_MS);
        return 0; // reset counter after lock
      }
      return next;
    });
  }, []);

  const clearLockout = useCallback(() => {
    setLockoutUntil(null);
    setFailedAttempts(0);
  }, []);

  // ── Logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(async (reason: LogoutReason = 'manual') => {
    clearIdle();
    await firebaseSignOut(auth);
    setUser(null);
    setSignedOutMessage(
      reason === 'idle'
        ? 'Signed out due to inactivity.'
        : 'You have been signed out.'
    );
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

// Legacy exports kept for files still importing them — will be removed in cleanup sweep
export const ROLE_DEMO_PROFILES = {} as Record<string, AuthUser>;