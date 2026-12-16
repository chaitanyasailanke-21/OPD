import { describe, expect, it } from 'vitest';
import { parseRedFlags } from './H1ReplayPanel';

describe('replay red-flag parsing', () => {
  it('splits the official semicolon-delimited string, not a pipe-delimited string', () => {
    expect(parseRedFlags('RF_CHEST_PAIN_CARDIAC; RF_POISONING')).toEqual([
      'RF_CHEST_PAIN_CARDIAC', 'RF_POISONING',
    ]);
    expect(parseRedFlags('RF_CHEST_PAIN_CARDIAC|RF_POISONING')).toEqual([
      'RF_CHEST_PAIN_CARDIAC|RF_POISONING',
    ]);
  });
});
