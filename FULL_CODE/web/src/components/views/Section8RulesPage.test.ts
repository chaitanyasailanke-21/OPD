import { describe, expect, it } from 'vitest';
import { SECTION8_SAMPLE_CASES, runSection8SampleCase } from './Section8RulesPage';

describe('Section 8 rules page self-test samples', () => {
  it('includes and passes a sample for every Section 8 rule ID', () => {
    expect(SECTION8_SAMPLE_CASES).toHaveLength(26);
    for (const sample of SECTION8_SAMPLE_CASES) expect(runSection8SampleCase(sample), sample.id).toBe(true);
  });
});
