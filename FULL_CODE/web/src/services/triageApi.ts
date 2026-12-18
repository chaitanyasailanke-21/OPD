import type { SymptomTagId } from './symptomTagCatalog';
import { VALID_SYMPTOM_TAG_IDS } from './symptomTagCatalog';
import { localApi } from '../lib/localApi';

export interface GeminiTagResponse {
  available: boolean;
  extraTags: SymptomTagId[];
  model: string | null;
  reason?: string;
}

/** Conservative client-side de-identification; the API repeats this check. */
export function redactExternalComplaint(value: string): string {
  return value
    .slice(0, 2000)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/\b\d{12}\b/g, '[REDACTED_ID]')
    .replace(/\b(?:my name is|name is|patient name is|mera naam hai)\s+[\p{L}][\p{L}.'-]*(?:\s+[\p{L}][\p{L}.'-]*){0,2}/giu, '[REDACTED_NAME]');
}

export async function fetchGeminiExtraSymptomTags(params: {
  complaintText: string;
  knownConditions: string[];
  currentMedicines: string[];
  /** Explicit per-request clinician consent; omission/false blocks all network calls. */
  consentToExternalProcessing: boolean;
}): Promise<GeminiTagResponse> {
  if (params.consentToExternalProcessing !== true) {
    return { available: false, extraTags: [], model: null, reason: 'External symptom matching is off. No patient text was sent.' };
  }
  if (!params.complaintText || params.complaintText.trim().length < 3) {
    return {
      available: false,
      extraTags: [],
      model: null,
      reason: 'Enter a patient complaint to run optional Gemini symptom matching.',
    };
  }

  try {
    if (!localApi) throw new Error('Local database API is unavailable.');
    const { data: sessionData } = await localApi.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error('Staff session required.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const redactedComplaint = redactExternalComplaint(params.complaintText).trim();
    if (redactedComplaint.length < 3) {
      return { available: false, extraTags: [], model: null, reason: 'No de-identified complaint text remains to send.' };
    }
    const response = await fetch('/api/symptom-tags', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ complaint: redactedComplaint, consentToExternalProcessing: true }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      return {
        available: false,
        extraTags: [],
        model: null,
        reason: 'Local symptom lexicon baseline active (Gemini service unavailable).',
      };
    }

    const data = (await response.json()) as {
      available?: boolean;
      extraTags?: unknown;
      model?: string | null;
      reason?: string;
    };

    const validSet = new Set<string>(VALID_SYMPTOM_TAG_IDS);
    const extraTags = Array.isArray(data.extraTags)
      ? data.extraTags.filter((t): t is SymptomTagId => typeof t === 'string' && validSet.has(t))
      : [];

    return {
      available: Boolean(data.available),
      extraTags,
      model: data.model ?? null,
      reason: data.reason,
    };
  } catch {
    return {
      available: false,
      extraTags: [],
      model: null,
      reason: 'Local symptom lexicon baseline active (Gemini unreachable).',
    };
  }
}
