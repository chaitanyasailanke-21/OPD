import { supabase } from '../lib/supabase';
import type { RawTriageIntake, TriageRawResult } from './intake';

interface ModelResponse {
  level: 1 | 2 | 3 | 4 | 5 | 'ABSTAIN';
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
    throw new Error(payload && 'error' in payload ? payload.error : 'The trained triage model is unavailable.');
  }

  const abstained = payload.level === 'ABSTAIN';
  const reasons = [payload.reasoning, `${payload.model} produced this demo result using the canonical submission inference path.`, `Emergency probability: ${(payload.emergencyScore * 100).toFixed(1)}%.`].filter(Boolean);
  return {
    ...rules,
    level: payload.level,
    department: payload.department,
    redFlags: [...new Set(payload.redFlags)].sort(),
    rulesFired: payload.vitalRules,
    reasons,
    abstained,
    abstentionMessage: abstained ? 'Cannot assess. Send to nurse now.' : undefined,
    modelDecision: abstained ? undefined : {
      name: payload.model,
      level: payload.level as 1 | 2 | 3 | 4 | 5,
      emergencyScore: payload.emergencyScore,
      emergencyDetected: payload.emergencyDetected,
    },
  };
}
