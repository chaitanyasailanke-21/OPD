import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TriageSection8Rules } from './TriageSection8Rules';
import { TriageValidationRecall } from './TriageValidationRecall';

describe('triage demo safety evidence', () => {
  it('labels strict and ABSTAIN-inclusive emergency recall separately', () => {
    const markup = renderToStaticMarkup(createElement(TriageValidationRecall));
    expect(markup).toContain('Strict emergency recall');
    expect(markup).toContain('27.4%');
    expect(markup).toContain('Official scorer recall');
    expect(markup).toContain('100.0%');
    expect(markup).toContain('Counts ABSTAIN as captured');
    expect(markup).toContain('Only 99 cases (1.8%) were truly unassessable.');
    expect(markup).toContain('not clinical validation');
  });

  it('shows fired Section 8 IDs and has a separate no-rule state', () => {
    const fired = renderToStaticMarkup(createElement(TriageSection8Rules, { ruleIds: ['SPO2_CRITICAL_85'] }));
    const clear = renderToStaticMarkup(createElement(TriageSection8Rules, { ruleIds: [] }));
    expect(fired).toContain('SPO2_CRITICAL_85');
    expect(fired).toContain('urgency floor');
    expect(clear).toContain('No Section 8 vital escalation rule fired');
  });
});
