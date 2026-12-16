import { describe, expect, it } from 'vitest';
import { assess } from './index';

describe('shared Python/TypeScript red-flag aliases', () => {
  it.each([
    ['saans nahi aa rahi', 'shortness_of_breath'],
    ['chest pn', 'chest_pain'],
    ['chest pnnn!!!', 'chest_pain'],
  ])('recognizes %s as %s', (complaint, tag) => {
    const result = assess({
      age: 30,
      complaint,
      conditions: [],
      medications: [],
    });
    expect(result.matchedSymptomTags).toContain(tag);
  });
});
