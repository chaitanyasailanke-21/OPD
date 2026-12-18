import { describe, expect, it } from 'vitest';
import { localApiMessage } from './localApiMessage';

describe('local API error guidance', () => {
  it('guides an expired staff session back to login', () => {
    expect(localApiMessage({ code: '401', message: 'private detail' })).toContain('Sign in again');
  });
  it('keeps permission errors generic', () => {
    expect(localApiMessage({ code: '403', message: 'private detail' })).toContain('staff role');
  });
  it('explains that the local service must be running', () => {
    expect(localApiMessage({ code: 'LOCAL_API_OFFLINE', message: 'private detail' })).toContain('Start the local hospital app');
  });
  it('does not classify unrelated failures', () => {
    expect(localApiMessage({ code: '500', message: 'private detail' })).toBeNull();
  });
});
