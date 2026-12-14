import type { SymptomTagId } from './triageEngine';
import { VALID_SYMPTOM_TAG_IDS } from './triageEngine';
import { supabase } from '../lib/supabase';

export interface GeminiTagResponse {
  available: boolean;
  extraTags: SymptomTagId[];
  model: string | null;
  reason?: string;
}

export async function fetchGeminiExtraSymptomTags(params: {
  complaintText: string;
  knownConditions: string[];
  currentMedicines: string[];
}): Promise<GeminiTagResponse> {
  if (!params.complaintText || params.complaintText.trim().length < 3) {
    return {
      available: false,
      extraTags: [],
      model: null,
      reason: 'Enter a patient complaint to run optional Gemini symptom matching.',
    };
  }

  try {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error('Staff session required.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const response = await fetch('/api/symptom-tags', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ complaint: params.complaintText }),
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
