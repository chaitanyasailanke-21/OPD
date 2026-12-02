/**
 * Centralized API client for communicating with the FastAPI backend.
 * Reads VITE_API_URL with a fallback to http://127.0.0.1:8000.
 */

const getApiBaseUrl = (): string => {
  const envUrl =
    (typeof import.meta !== 'undefined' && (import.meta as any).env && (import.meta as any).env.VITE_API_URL) ||
    (typeof process !== 'undefined' && process.env && process.env.VITE_API_URL) ||
    '';
  if (typeof envUrl === 'string' && /^https?:\/\//i.test(envUrl.trim())) {
    return envUrl.trim();
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://127.0.0.1:8000';
};

export const API_BASE_URL = getApiBaseUrl().replace(/\/+$/, '');

export interface ApiResponseMeta<T> {
  data: T;
  source: 'live_backend' | 'demo_fallback';
  timestamp: string;
  isLive: boolean;
  error?: string;
}

/**
 * Checks if the backend server is reachable at /api/health with a 1.5s timeout.
 */
export async function checkBackendHealth(): Promise<{ online: boolean; detail?: string }> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);

    const res = await fetch(`${API_BASE_URL}/api/health`, {
      signal: controller.signal,
      credentials: 'include',
      headers: { 'Accept': 'application/json' }
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      return { online: data.status === 'ok' || data.database === 'connected' };
    }
    return { online: false, detail: `HTTP ${res.status}` };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unreachable';
    return { online: false, detail: msg };
  }
}
