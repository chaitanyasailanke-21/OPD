/** Return safe, actionable guidance without exposing raw database error details. */
export function supabaseRpcMessage(
  error: { code?: string; message?: string } | null,
  functionName: string,
  migrationFile: string,
): string | null {
  if (!error) return null;
  if (error.code === 'PGRST202' || error.code === '42883') {
    return `Supabase is missing ${functionName}. Run ${migrationFile} in the SQL Editor, then refresh.`;
  }
  if (error.code === '42501') {
    return 'Supabase denied this action. Sign in again and verify the staff role and table policies.';
  }
  return null;
}
