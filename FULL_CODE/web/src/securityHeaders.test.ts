import { describe, expect, it } from 'vitest';
import deployment from '../vercel.json';
import { readFileSync } from 'node:fs';

describe('deployment security headers', () => {
  it('sets browser hardening headers and a scoped content policy', () => {
    const headers = deployment.headers[0].headers;
    const values = new Map(headers.map(header => [header.key.toLowerCase(), header.value]));
    expect(values.get('x-content-type-options')).toBe('nosniff');
    expect(values.get('x-frame-options')).toBe('DENY');
    expect(values.get('strict-transport-security')).toContain('max-age=31536000');
    expect(values.get('permissions-policy')).toContain('camera=()');
    const csp = values.get('content-security-policy') ?? '';
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain('https://*.supabase.co');
    expect(csp).not.toContain('https:;');
  });

  it('keeps anon insert hardening and AI budget fail-closed in the proposed migration', () => {
    const sql = readFileSync(new URL('../../supabase/009_security_hardening.sql', import.meta.url), 'utf8');
    expect(sql).toContain('drop policy if exists public_insert_prearrival');
    expect(sql).toContain('drop policy if exists public_insert_contact');
    expect(sql).toContain('alter table public.staff_ai_request_attempts enable row level security');
    expect(sql).toContain('if v_count >= 10 then');
    expect(sql).toContain("auth.role(), 'anon'");
    const requestTable = sql.split('create table if not exists public.staff_ai_request_attempts')[1]?.split(');')[0] ?? '';
    expect(requestTable).toContain('user_id uuid not null');
    expect(requestTable).toContain('created_at timestamptz');
    expect(requestTable).not.toMatch(/complaint|payload|message/i);
    const anonymousLimiter = readFileSync(new URL('../../supabase/003_limit_anon_inserts.sql', import.meta.url), 'utf8');
    expect(anonymousLimiter.indexOf("request_headers ->> 'cf-connecting-ip'")).toBeLessThan(anonymousLimiter.indexOf("request_headers ->> 'x-client-token'"));
  });
});
