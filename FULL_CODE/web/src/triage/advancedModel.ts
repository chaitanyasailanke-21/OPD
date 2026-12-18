import { supabase } from '../lib/supabase';
import type { RawTriageIntake, TriageRawResult } from './intake';

interface ModelResponse {
  // The Python JSON API serializes numeric levels as strings.
  level: 1 | 2 | 3 | 4 | 5 | '1' | '2' | '3' | '4' | '5' | 'ABSTAIN';
  department: string;
  emergencyDetected: boolean;
  emergencyScore: number;
  redFlags: string[];
  model: string;
  vitalRules: string[];
  reasoning: string;
}

/** Calls the same portable Python inference used to build the challenge CSV. */
export async function triageWithAdvancedModel(
  intake: RawTriageIntake,
  rules: TriageRawResult,
  signal?: AbortSignal,
): Promise<TriageRawResult> {
  if (!supabase) throw new Error('Staff model service is not configured.');
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session?.access_token) throw new Error('Sign in again to use the trained triage model.');

  const response = await fetch('/api/triage', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(intake),
    signal,
  });
  const payload = await response.json().catch(() => null) as ModelResponse | { error?: string } | null;
  if (!response.ok || !payload || !('level' in payload)) {
    const detail = payload && 'error' in payload ? payload.error : 'No valid model response was returned.';
    throw new Error(`Triage API HTTP ${response.status}: ${detail}`);
  }

  const abstained = payload.level === 'ABSTAIN';
  const numericLevel = abstained ? 'ABSTAIN' : Number(payload.level);
  if (numericLevel !== 'ABSTAIN' && ![1, 2, 3, 4, 5].includes(numericLevel)) {
    throw new Error('The triage API returned an invalid level.');
  }
  const reasons = [payload.reasoning, `${payload.model} produced this demo result using the canonical submission inference path.`, `Emergency probability: ${(payload.emergencyScore * 100).toFixed(1)}%.`].filter(Boolean);
  return {
    ...rules,
    level: numericLevel as TriageRawResult['level'],
    department: payload.department,
    redFlags: [...new Set(payload.redFlags)].sort(),
    rulesFired: payload.vitalRules,
    reasons,
    abstained,
    abstentionMessage: abstained ? 'Cannot assess. Send to nurse now.' : undefined,
    modelDecision: abstained ? undefined : {
      name: payload.model,
      level: numericLevel as 1 | 2 | 3 | 4 | 5,
      emergencyScore: payload.emergencyScore,
      emergencyDetected: payload.emergencyDetected,
    },
  };
}
