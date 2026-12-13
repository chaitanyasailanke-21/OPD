import { expect, it } from 'vitest';
import fixture from '../test-data/parity.json';
import { cleanVitals, evaluateRulesOnly } from './section8';

it('matches Python rules-only level, red flags, and department on 500 training rows', () => {
  expect(fixture).toHaveLength(500);
  for (const [index, row] of fixture.entries()) {
    const result = evaluateRulesOnly({
      vitals: cleanVitals(row.vitals),
      ageYears: row.ageYears,
      pregnant: row.pregnant,
      respiratoryDistress: row.respiratoryDistress,
      redFlags: row.redFlags,
      features: row.features,
    });
    expect(result.triageLevel, `level row ${index}`).toBe(row.expected.triageLevel);
    expect(result.department, `department row ${index}`).toBe(row.expected.department);
    expect(result.redFlags, `red flags row ${index}`).toEqual(row.expected.redFlags);
  }
});
