import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler, { redactExternalComplaint } from './symptom-tags';
import { VALID_SYMPTOM_TAG_IDS } from '../src/services/symptomTagCatalog';

function responseHarness() {
  let statusCode = 0;
  let body: unknown;
  const headers: Record<string, string> = {};
  const response = {
    status(code: number) { statusCode = code; return response; },
    json(value: unknown) { body = value; },
    setHeader(name: string, value: string) { headers[name] = value; },
  };
  return { response, get statusCode() { return statusCode; }, get body() { return body; }, headers };
}

describe('symptom-tags API', () => {
  const originalUrl = process.env.VITE_SUPABASE_URL;
  const originalAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.VITE_SUPABASE_URL = 'https://unit-test.supabase.co';
    process.env.VITE_SUPABASE_ANON_KEY = 'unit-test-anon-key';
    process.env.GEMINI_API_KEY = 'unit-test-gemini-key';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalUrl === undefined) delete process.env.VITE_SUPABASE_URL;
    else process.env.VITE_SUPABASE_URL = originalUrl;
    if (originalAnonKey === undefined) delete process.env.VITE_SUPABASE_ANON_KEY;
    else process.env.VITE_SUPABASE_ANON_KEY = originalAnonKey;
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
  });

  it('rejects a POST without a Supabase session before calling external services', async () => {
    const harness = responseHarness();
    await handler({ method: 'POST', headers: {}, body: { complaint: 'chest pain', consentToExternalProcessing: true } }, harness.response);
    expect(harness.statusCode).toBe(401);
    expect(harness.body).toEqual({ available: false, extraTags: [], model: null });
    expect(harness.headers['Cache-Control']).toBe('no-store');
  });

  it('keeps external symptom matching off unless explicitly opted in', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const harness = responseHarness();
    await handler({ method: 'POST', headers: {}, body: { complaint: 'synthetic complaint' } }, harness.response);
    expect(harness.statusCode).toBe(200);
    expect(harness.body).toEqual({ available: false, extraTags: [], model: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('redacts common direct identifiers before any upstream request', () => {
    const redacted = redactExternalComplaint('My name is Asha Rao, call 9876543210, email a.sha@example.test, ID 123456789012; chest pain');
    expect(redacted).not.toContain('Asha Rao');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('a.sha@example.test');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).toContain('chest pain');
  });

  it('rejects non-POST requests', async () => {
    const harness = responseHarness();
    await handler({ method: 'GET', headers: {} }, harness.response);
    expect(harness.statusCode).toBe(405);
  });

  it('validates the staff session and filters Gemini output to allowed tags', async () => {
    const permittedTag = VALID_SYMPTOM_TAG_IDS[0];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'staff-user', app_metadata: { role: 'nurse' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response('true', { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ tags: [permittedTag, 'NOT_ALLOWED', permittedTag] }) }] } }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const harness = responseHarness();
    await handler({
      method: 'POST',
      headers: { authorization: 'Bearer unit-test-session' },
      body: { complaint: 'My name is Asha Rao, call 9876543210. A supported synthetic complaint.', consentToExternalProcessing: true },
    }, harness.response);

    expect(harness.statusCode).toBe(200);
    expect(harness.body).toEqual({ available: true, extraTags: [permittedTag], model: 'gemini-2.5-flash' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[1][0])).toContain('/rest/v1/rpc/consume_staff_ai_budget');
    expect(fetchMock.mock.calls[2][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
    const upstreamBody = JSON.parse(String((fetchMock.mock.calls[2][1] as RequestInit).body));
    expect(upstreamBody.contents[0].parts[0].text).not.toContain('Asha Rao');
    expect(upstreamBody.contents[0].parts[0].text).not.toContain('9876543210');
    expect(upstreamBody.contents[0].parts[0].text).toContain('[REDACTED_NAME]');
    expect((fetchMock.mock.calls[2][1] as RequestInit).headers).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'unit-test-gemini-key',
    });
  });

  it('fails closed after the staff request budget is exhausted', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'staff-user', app_metadata: { role: 'nurse' } }), { status: 200 }))
      .mockResolvedValueOnce(new Response('false', { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const harness = responseHarness();
    await handler({ method: 'POST', headers: { authorization: 'Bearer unit-test-session' }, body: { complaint: 'synthetic symptom complaint', consentToExternalProcessing: true } }, harness.response);
    expect(harness.statusCode).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails closed when the persistent rate-limit migration is unavailable', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'staff-user', app_metadata: { role: 'nurse' } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'function not found' }), { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    const harness = responseHarness();
    await handler({ method: 'POST', headers: { authorization: 'Bearer unit-test-session' }, body: { complaint: 'synthetic symptom complaint', consentToExternalProcessing: true } }, harness.response);
    expect(harness.statusCode).toBe(503);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails closed when the caller has a non-staff role', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({
      id: 'ordinary-user', app_metadata: { role: 'patient' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const harness = responseHarness();
    await handler({
      method: 'POST',
      headers: { authorization: 'Bearer unit-test-session' },
      body: { complaint: 'Synthetic complaint.', consentToExternalProcessing: true },
    }, harness.response);
    expect(harness.statusCode).toBe(401);
    expect(harness.body).toEqual({ available: false, extraTags: [], model: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
