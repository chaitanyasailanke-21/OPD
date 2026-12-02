import { GoogleGenAI, Type } from '@google/genai';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import {
  matchSymptomsLocally,
  sanitizeGeminiTags,
  SYMPTOM_LEXICON,
  VALID_SYMPTOM_TAG_IDS,
} from '../services/triageEngine';

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 64 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8').trim();
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function isOriginAllowed(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export async function extractExtraTagsWithGemini(params: {
  complaintText: string;
  knownConditions?: string[];
  currentMedicines?: string[];
  localBaselineTags?: string[];
}): Promise<{
  available: boolean;
  extraTags: string[];
  model: string | null;
  reason?: string;
}> {
  const complaint = params.complaintText.trim();
  const localTags = matchSymptomsLocally(
    complaint,
    Array.isArray(params.localBaselineTags) ? [] : [],
  );

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      available: false,
      extraTags: [],
      model: null,
      reason: 'Gemini unavailable — using local symptom lexicon baseline.',
    };
  }

  if (complaint.length < 3) {
    return {
      available: true,
      extraTags: [],
      model: 'gemini-4-hydrogen',
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const lexiconSummary = SYMPTOM_LEXICON.map(e => `${e.id}: ${e.label} (${e.plainDescription})`).join('\n');
    const prompt = [
      `Patient complaint in their own words: "${complaint}"`,
      params.knownConditions?.length ? `Known conditions: ${params.knownConditions.join(', ')}` : '',
      params.currentMedicines?.length ? `Current medicines: ${params.currentMedicines.join(', ')}` : '',
      `Already matched local tags: ${localTags.length ? localTags.join(', ') : 'none'}`,
      '',
      'Fixed allowed symptom tags:',
      lexiconSummary,
      '',
      'Return ONLY additional tag IDs from the fixed list above that clearly apply to the patient complaint and are not already in the local baseline. Do not invent tags. Return an empty array if no extra tags apply.',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a clinical triage symptom tagger. Map the patient complaint strictly to matching tag IDs from the provided fixed enum list. Return JSON only.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tags: {
              type: Type.ARRAY,
              items: {
                type: Type.STRING,
                enum: [...VALID_SYMPTOM_TAG_IDS],
              },
              description: 'Additional fixed-lexicon symptom tag IDs implied by the complaint.',
            },
          },
          required: ['tags'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as { tags?: unknown };
    const { extraTags } = sanitizeGeminiTags(parsed.tags, localTags);

    return {
      available: true,
      extraTags,
      model: 'gemini-4-hydrogen',
    };
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Gemini request failed';
    return {
      available: false,
      extraTags: [],
      model: null,
      reason: `Gemini unavailable (${detail}) — local symptom lexicon baseline used.`,
    };
  }
}

export function triageGeminiPlugin(): Plugin {
  return {
    name: 'aims-triage-gemini-middleware',
    configureServer(server) {
      server.middlewares.use('/api/triage', async (req, res, next) => {
        const pathname = (req.url || '/').split('?')[0];
        const method = (req.method || 'GET').toUpperCase();

        if (method === 'POST' && pathname === '/extract-tags') {
          if (!isOriginAllowed(req)) {
            sendJson(res, 403, { detail: 'Cross-origin request rejected.' });
            return;
          }

          const cookies = parseCookies(req.headers.cookie);
          if (!cookies.aims_access_token) {
            sendJson(res, 401, { detail: 'Staff authentication required.' });
            return;
          }

          try {
            const body = await readJsonBody(req);
            const complaintText = typeof body.complaintText === 'string' ? body.complaintText : '';
            const knownConditions = Array.isArray(body.knownConditions)
              ? body.knownConditions.filter((x): x is string => typeof x === 'string')
              : [];
            const currentMedicines = Array.isArray(body.currentMedicines)
              ? body.currentMedicines.filter((x): x is string => typeof x === 'string')
              : [];

            const result = await extractExtraTagsWithGemini({
              complaintText,
              knownConditions,
              currentMedicines,
            });
            sendJson(res, 200, result);
            return;
          } catch {
            sendJson(res, 400, { detail: 'Invalid JSON request payload.' });
            return;
          }
        }

        next();
      });
    },
  };
}
