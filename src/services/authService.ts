import type { AuthUser, DemoAccount } from '../types';
import { API_BASE_URL } from './apiClient';

export class AuthApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
  }
}

export interface LoginResult {
  user: AuthUser;
  message: string;
  source: 'fastapi' | 'preview';
}

export interface DemoAccountsResult {
  demoMode: boolean;
  accounts: DemoAccount[];
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = 2500,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      credentials: 'include',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function getPreviewAuthUrl(path: string): string | null {
  if (typeof window === 'undefined') return null;
  const origin = window.location.origin.replace(/\/+$/, '');
  if (!origin || origin === API_BASE_URL) return null;
  return `${origin}/api/auth${path}`;
}

async function requestAuthEndpoint(
  path: string,
  options: RequestInit = {},
): Promise<{ response: Response; source: 'fastapi' | 'preview' }> {
  const fastapiUrl = `${API_BASE_URL}/api/auth${path}`;
  try {
    const res = await fetchWithTimeout(fastapiUrl, options, 2000);
    if (res.status !== 404) {
      return { response: res, source: 'fastapi' };
    }
  } catch {
    // Fall through to preview auth middleware
  }
  const previewUrl = getPreviewAuthUrl(path);
  if (!previewUrl) {
    throw new Error('Authentication server unreachable.');
  }
  const res = await fetchWithTimeout(previewUrl, options, 3000);
  return { response: res, source: 'preview' };
}

async function parseErrorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string; message?: string };
    return data.detail || data.message || fallback;
  } catch {
    return fallback;
  }
}

export async function loginApi(email: string, password: string): Promise<LoginResult> {
  const { response, source } = await requestAuthEndpoint('/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const detail = await parseErrorDetail(response, `Sign in failed (HTTP ${response.status}).`);
    throw new AuthApiError(response.status, detail);
  }

  const data = (await response.json()) as { user: AuthUser; message: string };
  return {
    user: data.user,
    message: data.message || 'Signed in successfully.',
    source,
  };
}

export async function logoutApi(): Promise<{ message: string }> {
  try {
    const { response } = await requestAuthEndpoint('/logout', {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const data = (await response.json()) as { message?: string };
      return { message: data.message || 'Signed out successfully.' };
    }
  } catch {
    // Even if server is unreachable, clear client session state cleanly
  }
  return { message: 'Signed out successfully.' };
}

export async function getMeApi(): Promise<AuthUser | null> {
  try {
    const { response } = await requestAuthEndpoint('/me', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    return (await response.json()) as AuthUser;
  } catch {
    return null;
  }
}

export async function changePasswordApi(
  currentPassword: string,
  newPassword: string,
): Promise<{ message: string }> {
  const { response } = await requestAuthEndpoint('/change-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });

  if (!response.ok) {
    const detail = await parseErrorDetail(
      response,
      `Failed to update password (HTTP ${response.status}).`,
    );
    throw new AuthApiError(response.status, detail);
  }

  const data = (await response.json()) as { message?: string };
  return { message: data.message || 'Password updated successfully.' };
}

export async function getDemoAccountsApi(): Promise<DemoAccountsResult> {
  try {
    const { response } = await requestAuthEndpoint('/demo-accounts', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { demoMode: false, accounts: [] };
    }
    const data = (await response.json()) as {
      demo_mode?: boolean;
      accounts?: DemoAccount[];
    };
    return {
      demoMode: Boolean(data.demo_mode),
      accounts: Array.isArray(data.accounts) ? data.accounts : [],
    };
  } catch {
    return { demoMode: false, accounts: [] };
  }
}
