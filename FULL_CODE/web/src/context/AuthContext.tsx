import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode,
} from 'react';
import type { UserRole, AuthUser } from '../types';
import { localApi, type LocalSession } from '../lib/localApi';

export type LogoutReason = 'manual' | 'idle';

const IDLE_MS = 10 * 60 * 1000;

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signedOutMessage: string | null;
  idleWarningSeconds: number | null;
  loginAsDemo: (role: 'nurse' | 'admin') => Promise<void>;
  logout: (reason?: LogoutReason) => void;
  staySignedIn: () => void;
  clearSignedOutMessage: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function userFromSession(session: LocalSession | null): AuthUser | null {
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
    authSource: 'local',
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
  const idleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warnRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!localApi) {
      setIsLoading(false);
      return;
    }
    let mounted = true;
    void localApi.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const restored = userFromSession(data.session);
      setUser(restored);
      if (data.session && !restored) setTimeout(() => { void localApi?.auth.signOut(); }, 0);
      setIsLoading(false);
    });
    const { data: { subscription } } = localApi.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const restored = userFromSession(session);
      setUser(restored);
      if (session && !restored) setTimeout(() => { void localApi?.auth.signOut(); }, 0);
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
          void localApi?.auth.signOut();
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

  const loginAsDemo = useCallback(async (role: 'nurse' | 'admin') => {
    const client = localApi;
    let data: Awaited<ReturnType<typeof client.auth.signInAsDemo>>['data'];
    let error: Awaited<ReturnType<typeof client.auth.signInAsDemo>>['error'];
    try {
      ({ data, error } = await client.auth.signInAsDemo(role));
    } catch {
      throw new Error('LOCAL_DEMO_UNAVAILABLE');
    }
    if (error || !data.session) {
      throw new Error('LOCAL_DEMO_UNAVAILABLE');
    }
    const signedIn = userFromSession(data.session);
    if (!signedIn) {
      await client.auth.signOut();
      throw new Error('LOCAL_DEMO_UNAVAILABLE');
    }
    setUser(signedIn);
    clearSignedOutMessage();
  }, []);

  const logout = useCallback((reason: LogoutReason = 'manual') => {
    clearIdle();
    void localApi?.auth.signOut();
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
      loginAsDemo,
      logout,
      staySignedIn,
      clearSignedOutMessage,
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

