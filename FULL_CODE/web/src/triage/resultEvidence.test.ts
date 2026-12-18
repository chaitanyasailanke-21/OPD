import { describe, expect, it } from 'vitest';
import definitions from './redFlagDefinitions.json';
import lexicon from './intake-lexicon.json';
import { modelConfidencePercent, redFlagDescription } from './resultEvidence';

describe('triage result evidence', () => {
  it('has a primer definition for every allowed red-flag code', () => {
    const codes = (lexicon as { redFlagCodes: string[] }).redFlagCodes;
    expect(Object.keys(definitions).sort()).toEqual([...codes].sort());
    for (const code of codes) expect(redFlagDescription(code)?.length).toBeGreaterThan(0);
  });

  it('formats only bounded model confidence values', () => {
    expect(modelConfidencePercent(0.876)).toBe(88);
    expect(modelConfidencePercent(undefined)).toBeUndefined();
    expect(modelConfidencePercent(1.1)).toBeUndefined();
  });
});
