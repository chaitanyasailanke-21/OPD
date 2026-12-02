import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser, DemoAccount, UserRole } from '../types';
import { SEED_USERS } from '../data/c5SeedData';

const ROLE_STORAGE_KEY = 'aims-active-role';

export type LogoutReason = 'manual' | 'idle';

const DEFAULT_LANGUAGE_BY_ROLE: Record<UserRole, 'en' | 'hi' | 'te'> = {
  Patient: 'te',
  Caregiver: 'te',
  'Health worker (ASHA/ANM)': 'te',
  'Care coordinator': 'en',
  Nurse: 'en',
  Doctor: 'en',
  Admin: 'en',
  'Emergency Desk': 'en',
  'Bed Manager': 'en',
  'Lab Technician': 'en',
};

function buildRoleProfile(role: UserRole): AuthUser {
  const seed = SEED_USERS.find(u => u.role === role);
  if (seed) {
    return {
      id: seed.uid,
      name: seed.name,
      email: seed.email,
      role: seed.role,
      active: seed.active,
      linkedPatientIds: seed.linkedPatientIds,
      language: seed.language,
      authSource: 'preview',
    };
  }

  const slug = role.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    id: `usr-demo-${slug}`,
    name: `${role} (Demo)`,
    email: `${slug}@aims.demo`,
    role,
    active: true,
    linkedPatientIds: role === 'Patient' || role === 'Caregiver' ? ['usr-demo-patient'] : [],
    language: DEFAULT_LANGUAGE_BY_ROLE[role] ?? 'en',
    authSource: 'preview',
  };
}

export const ROLE_DEMO_PROFILES: Record<UserRole, AuthUser> = {
  Nurse: buildRoleProfile('Nurse'),
  Doctor: buildRoleProfile('Doctor'),
  'Care coordinator': buildRoleProfile('Care coordinator'),
  Patient: buildRoleProfile('Patient'),
  Caregiver: buildRoleProfile('Caregiver'),
  'Health worker (ASHA/ANM)': buildRoleProfile('Health worker (ASHA/ANM)'),
  Admin: buildRoleProfile('Admin'),
  'Emergency Desk': buildRoleProfile('Emergency Desk'),
  'Bed Manager': buildRoleProfile('Bed Manager'),
  'Lab Technician': buildRoleProfile('Lab Technician'),
};

function getInitialUser(): AuthUser {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const saved = sessionStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
      if (saved && saved in ROLE_DEMO_PROFILES) {
        return ROLE_DEMO_PROFILES[saved];
      }
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return ROLE_DEMO_PROFILES.Nurse;
}

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  demoMode: boolean;
  demoAccounts: DemoAccount[];
  signedOutMessage: string | null;
  idleWarningSeconds: number | null;
  switchRole: (role: UserRole) => AuthUser;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: () => Promise<AuthUser>;
  logout: (reason?: LogoutReason) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>;
  staySignedIn: () => void;
  clearSignedOutMessage: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(getInitialUser);
  const [signedOutMessage, setSignedOutMessage] = useState<string | null>(null);

  const demoAccounts: DemoAccount[] = Object.values(ROLE_DEMO_PROFILES).map(profile => ({
    name: profile.name,
    email: profile.email,
    password: '',
    role: profile.role,
  }));

  const switchRole = useCallback((role: UserRole): AuthUser => {
    const profile = ROLE_DEMO_PROFILES[role] ?? ROLE_DEMO_PROFILES.Nurse;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(ROLE_STORAGE_KEY, profile.role);
      }
    } catch {
      // Ignore storage access errors
    }
    setSignedOutMessage(null);
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(async (_reason: LogoutReason = 'manual') => {
    const fallback = switchRole('Nurse');
    setUser(fallback);
    setSignedOutMessage('Switched back to default Nurse workspace.');
  }, [switchRole]);

  const staySignedIn = useCallback(() => {
    // Passwordless workspace mode has no idle lock
  }, []);

  const login = useCallback(async (email: string): Promise<AuthUser> => {
    const matched = Object.values(ROLE_DEMO_PROFILES).find(
      p => p.email.toLowerCase() === email.trim().toLowerCase(),
    );
    return switchRole(matched?.role ?? 'Nurse');
  }, [switchRole]);

  const loginWithGoogle = useCallback(async (): Promise<AuthUser> => {
    return switchRole('Nurse');
  }, [switchRole]);

  const changePassword = useCallback(async (): Promise<string> => {
    return 'Login has been removed for preview mode; password changes are not required.';
  }, []);

  const clearSignedOutMessage = useCallback(() => {
    setSignedOutMessage(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: true,
        isLoading: false,
        demoMode: true,
        demoAccounts,
        signedOutMessage,
        idleWarningSeconds: null,
        switchRole,
        login,
        loginWithGoogle,
        logout,
        changePassword,
        staySignedIn,
        clearSignedOutMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
