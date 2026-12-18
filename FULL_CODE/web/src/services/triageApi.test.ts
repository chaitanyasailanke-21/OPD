import { describe, expect, it } from 'vitest';
import { redactExternalComplaint } from './triageApi';

describe('optional external complaint processing privacy gate', () => {
  it('redacts identifiers before constructing the external API request', () => {
    const result = redactExternalComplaint('My name is Asha Rao. Call 9876543210 or a.sha@example.test. Chest pain today.');
    expect(result).not.toContain('Asha Rao');
    expect(result).not.toContain('9876543210');
    expect(result).not.toContain('a.sha@example.test');
    expect(result).toContain('Chest pain today.');
  });
});
