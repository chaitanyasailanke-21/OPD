import { createClient } from '@supabase/supabase-js';
import { VALID_SYMPTOM_TAG_IDS } from '../src/services/triageEngine';

interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
}

const empty = { available: false, extraTags: [], model: null };
const MAX_COMPLAINT_LENGTH = 2000;

function env(name: string): string {
  const processLike = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return processLike?.env?.[name] ?? '';
}

function bearerToken(headers: ApiRequest['headers']): string {
  const value = headers.authorization ?? headers.Authorization;
  const header = Array.isArray(value) ? value[0] : value;
  return header?.match(/^Bearer\s+(.+)$/i)?.[1] ?? '';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'POST') return res.status(405).json(empty);

  const url = env('VITE_SUPABASE_URL');
  const anonKey = env('VITE_SUPABASE_ANON_KEY');
  const token = bearerToken(req.headers ?? {});
  if (!url || !anonKey || !token) return res.status(401).json(empty);

  try {
    const auth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: authError } = await auth.auth.getUser(token);
    const role = String(user?.app_metadata?.role ?? '').toLowerCase();
    if (authError || !user || !['nurse', 'admin'].includes(role)) return res.status(401).json(empty);

    const body = req.body as { complaint?: unknown } | null;
    const complaint = typeof body?.complaint === 'string' ? body.complaint.trim().slice(0, MAX_COMPLAINT_LENGTH) : '';
    const apiKey = env('GEMINI_API_KEY');
    if (complaint.length < 3 || !apiKey) return res.status(200).json(empty);

    const allowed = [...VALID_SYMPTOM_TAG_IDS];
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: `Extract only symptom tags explicitly supported by this complaint. Do not infer a diagnosis, triage level, urgency, or treatment. Complaint: ${complaint}` }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: { tags: { type: 'ARRAY', items: { type: 'STRING', enum: allowed } } },
            required: ['tags'],
          },
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return res.status(200).json(empty);
    const result = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const parsed = JSON.parse(text) as { tags?: unknown };
    const permitted = new Set<string>(allowed);
    const extraTags = Array.isArray(parsed.tags)
      ? [...new Set(parsed.tags.filter((tag): tag is string => typeof tag === 'string' && permitted.has(tag)))]
      : [];
    return res.status(200).json({ available: true, extraTags, model: 'gemini-2.5-flash' });
  } catch {
    return res.status(200).json(empty);
  }
}
