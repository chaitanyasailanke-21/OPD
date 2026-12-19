import { useEffect, useMemo, useState } from 'react';
import { triageRaw, type RawTriageIntake, type TriageRawResult } from './intake';
import { triageWithAdvancedModel } from './advancedModel';
import { evaluateSection8 } from './section8';

export type AdvancedModelStatus = 'loading' | 'ready' | 'unavailable';

/** Offline mode uses Section 8 vital floors and explicit urgent symptom rules; otherwise it refers to a nurse. */
export function section8OnlyFallback(preview: TriageRawResult): TriageRawResult {
  const vital = evaluateSection8(preview.vitals, preview.ageYears, preview.pregnant, preview.respiratoryDistress);
  if (vital.levelFloor === 1 || vital.levelFloor === 2) {
    return {
      ...preview,
      level: vital.levelFloor,
      department: 'Emergency/Casualty',
      redFlags: [...preview.redFlags],
      rulesFired: vital.ruleIds,
      reasons: [`Offline Section 8 safety fallback applied vital rule(s): ${vital.ruleIds.join(', ')}.`, 'The canonical model is unavailable; a clinician must review this case.'],
      abstained: false,
      abstentionMessage: undefined,
      modelDecision: undefined,
    };
  }

  if (preview.abstained) return preview;

  if (typeof preview.level === 'number' && preview.level <= 2) {
    return {
      ...preview,
      reasons: [...preview.reasons, 'The canonical model is unavailable; this urgency is based on explicit safety rules and requires clinician review.'],
      modelDecision: undefined,
    };
  }

  const floorNote = vital.levelFloor === 3
    ? ` Section 8 amber rule(s) fired: ${vital.ruleIds.join(', ')}.`
    : '';
  return {
    ...preview,
    level: 'ABSTAIN',
    department: '',
    redFlags: [],
    rulesFired: vital.ruleIds,
    reasons: [`Offline fallback cannot assess without the canonical model.${floorNote}`, 'Send to nurse now.'],
    abstained: true,
    abstentionMessage: 'Model unavailable. Send to nurse now.',
    modelDecision: undefined,
  };
}

/** Debounces intake edits and prevents stale API responses from replacing newer results. */
export function useAdvancedTriage(intake: RawTriageIntake) {
  const key = JSON.stringify(intake);
  const preview = useMemo(() => triageRaw(intake), [intake]);
  const fallback = useMemo(() => section8OnlyFallback(preview), [preview]);
  const [state, setState] = useState<{ key: string; result: TriageRawResult; status: AdvancedModelStatus; latencyMs: number; errorMessage?: string }>({
    key,
    result: fallback,
    status: 'loading',
    latencyMs: 0,
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setState({ key, result: fallback, status: 'loading', latencyMs: 0 });
    const timer = window.setTimeout(() => {
      const startedAt = performance.now();
      void triageWithAdvancedModel(intake, preview, controller.signal).then(result => {
        if (active) setState({ key, result, status: 'ready', latencyMs: Math.max(1, Math.round(performance.now() - startedAt)) });
      }).catch(error => {
        if (active && !controller.signal.aborted) {
          setState({
            key,
            result: fallback,
            status: 'unavailable',
            latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
            errorMessage: error instanceof Error ? error.message : 'Triage API request failed.',
          });
        }
      });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [intake, key, preview, fallback]);

  return state.key === key ? state : {
    key,
    result: fallback,
    status: 'loading' as const,
    latencyMs: 0,
  };
}
