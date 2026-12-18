import { describe, expect, it } from 'vitest';
import { supabaseRpcMessage } from './supabaseRpcMessage';

describe('safe Supabase RPC guidance', () => {
  it('points missing functions to the matching SQL delta', () => {
    expect(supabaseRpcMessage({ code: 'PGRST202' }, 'set_visit_stage', '008_staff_workflow_rpcs.sql'))
      .toContain('008_staff_workflow_rpcs.sql');
  });
  it('gives role guidance for permission denial without leaking raw details', () => {
    expect(supabaseRpcMessage({ code: '42501', message: 'private database detail' }, 'set_visit_stage', '008.sql'))
      .toContain('staff role');
  });
  it('returns no classification for unrelated errors', () => {
    expect(supabaseRpcMessage({ code: 'XX000' }, 'set_visit_stage', '008.sql')).toBeNull();
  });
});
