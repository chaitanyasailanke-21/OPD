/** Short, safe guidance for local API failures. */
export function localApiMessage(error: { code?: string; message?: string } | null): string | null {
  if (!error) return null;
  if (error.code === '401') return 'Sign in again to the local hospital database.';
  if (error.code === '403') return 'Your local staff role cannot perform this action.';
  if (error.code === '404') return 'This operation is not available in the local service yet.';
  if (error.code === 'LOCAL_API_OFFLINE') return 'Start the local hospital app and try again.';
  return null;
}
