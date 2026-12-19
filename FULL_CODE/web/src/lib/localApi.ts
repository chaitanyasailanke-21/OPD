/** Browser adapter for the local FastAPI + SQLite service (no cloud client). */
export interface LocalUser { id: string; email: string; user_metadata: { staff_id: string }; app_metadata: { role: string } }
export interface LocalSession { access_token: string; expires_at: string; user: LocalUser }
type ApiError = { code?: string; message: string } | null;
type Result<T = any> = { data: T; error: ApiError };
const TOKEN_KEY = 'chandrapuri-local-session';
const listeners = new Set<(event: string, session: LocalSession | null) => void>();

function token(): string | null { return localStorage.getItem(TOKEN_KEY); }
async function request<T>(path: string, init: RequestInit = {}): Promise<Result<T>> {
  try {
    const headers = new Headers(init.headers);
    headers.set('Content-Type', 'application/json');
    const accessToken = token();
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await fetch(path, { ...init, headers });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) return { data: null as T, error: { code: String(response.status), message: body.detail || body.error || `Local API error ${response.status}` } };
    return { data: body as T, error: null };
  } catch (error) {
    return { data: null as T, error: { code: 'LOCAL_API_OFFLINE', message: error instanceof Error ? error.message : 'Local database API is unavailable.' } };
  }
}

class LocalQuery implements PromiseLike<Result> {
  private action = 'select';
  private columns: string[] = ['*'];
  private filters: Array<{ field: string; op: string; value: unknown }> = [];
  private orders: Array<{ column: string; descending: boolean }> = [];
  private maxRows?: number;
  private rows: Record<string, unknown> | Record<string, unknown>[] | null = null;
  private conflicts: string[] = [];
  private ignore = false;
  private singleMode: 'single' | 'maybe' | null = null;
  constructor(private table: string) {}
  select(fields = '*') { this.columns = fields.split(',').map(field => field.trim()).filter(Boolean); if (this.action === 'select') return this; return this; }
  insert(rows: Record<string, unknown> | Record<string, unknown>[]) { this.action = 'insert'; this.rows = rows; return this; }
  update(row: Record<string, unknown>) { this.action = 'update'; this.rows = row; return this; }
  delete() { this.action = 'delete'; return this; }
  upsert(rows: Record<string, unknown> | Record<string, unknown>[], options: { onConflict?: string; ignoreDuplicates?: boolean } = {}) { this.action = 'upsert'; this.rows = rows; this.conflicts = (options.onConflict ?? '').split(',').filter(Boolean); this.ignore = !!options.ignoreDuplicates; return this; }
  eq(field: string, value: unknown) { this.filters.push({ field, op: 'eq', value }); return this; }
  neq(field: string, value: unknown) { this.filters.push({ field, op: 'neq', value }); return this; }
  gt(field: string, value: unknown) { this.filters.push({ field, op: 'gt', value }); return this; }
  gte(field: string, value: unknown) { this.filters.push({ field, op: 'gte', value }); return this; }
  lt(field: string, value: unknown) { this.filters.push({ field, op: 'lt', value }); return this; }
  lte(field: string, value: unknown) { this.filters.push({ field, op: 'lte', value }); return this; }
  is(field: string, value: unknown) { this.filters.push({ field, op: 'is', value }); return this; }
  in(field: string, value: unknown[]) { this.filters.push({ field, op: 'in', value }); return this; }
  order(column: string, options: { ascending?: boolean } = {}) { this.orders.push({ column, descending: options.ascending === false }); return this; }
  limit(count: number) { this.maxRows = count; return this; }
  single() { this.singleMode = 'single'; return this; }
  maybeSingle() { this.singleMode = 'maybe'; return this; }
  private async execute(): Promise<Result> {
    const result = await request<{ data: any[] }>(`/api/db/${encodeURIComponent(this.table)}`, {
      method: 'POST', body: JSON.stringify({ action: this.action, rows: this.rows, columns: this.columns, filters: this.filters, orders: this.orders, limit: this.maxRows, on_conflict: this.conflicts, ignore_duplicates: this.ignore }),
    });
    if (result.error) return { data: null, error: result.error };
    const rows = result.data?.data ?? [];
    return { data: this.singleMode ? rows[0] ?? null : rows, error: null };
  }
  then<TResult1 = Result, TResult2 = never>(onfulfilled?: ((value: Result) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export const localApi = {
  from: (table: string) => new LocalQuery(table),
  async rpc(name: string, args: Record<string, unknown> = {}) {
    const result = await request<any>('/api/rpc', { method: 'POST', body: JSON.stringify({ name, args }) });
    return { data: result.data?.data ?? null, error: result.error };
  },
  auth: {
    async getSession(): Promise<{ data: { session: LocalSession | null }; error: ApiError }> {
      const value = token();
      if (!value) return { data: { session: null }, error: null };
      const result = await request<LocalSession>('/api/auth/session');
      if (result.error) { if (result.error.code === '401') localStorage.removeItem(TOKEN_KEY); return { data: { session: null }, error: result.error }; }
      return { data: { session: result.data }, error: null };
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const staffId = email.split('@')[0];
      const result = await request<LocalSession>('/api/auth/login', { method: 'POST', body: JSON.stringify({ staff_id: staffId, password }) });
      if (!result.error) { localStorage.setItem(TOKEN_KEY, result.data.access_token); listeners.forEach(listener => listener('SIGNED_IN', result.data)); }
      return { data: { session: result.error ? null : result.data }, error: result.error };
    },
    async signInAsDemo(role: 'nurse' | 'admin') {
      const result = await request<LocalSession>('/api/auth/demo-role', {
        method: 'POST', body: JSON.stringify({ role }),
      });
      if (!result.error) {
        localStorage.setItem(TOKEN_KEY, result.data.access_token);
        listeners.forEach(listener => listener('SIGNED_IN', result.data));
      }
      return { data: { session: result.error ? null : result.data }, error: result.error };
    },
    async signOut() {
      await request('/api/auth/logout', { method: 'POST', body: '{}' });
      localStorage.removeItem(TOKEN_KEY); listeners.forEach(listener => listener('SIGNED_OUT', null));
      return { error: null };
    },
    onAuthStateChange(callback: (event: string, session: LocalSession | null) => void) {
      listeners.add(callback);
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } };
    },
  },
  channel(_name: string) {
    let poll: number | undefined;
    let callback: (() => void) | undefined;
    return {
      on(_event: string, _filter: unknown, cb: () => void) { callback = cb; return this; },
      subscribe() { poll = window.setInterval(() => callback?.(), 2500); return this; },
      unsubscribe() { if (poll !== undefined) window.clearInterval(poll); },
    };
  },
  removeChannel(channel: { unsubscribe: () => void }) {
    channel.unsubscribe();
    return Promise.resolve('ok');
  },
};

export function requireLocalApi() { return localApi; }
