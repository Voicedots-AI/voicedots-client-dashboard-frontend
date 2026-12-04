/** Download endpoints return JSON errors even when Axios requests a Blob. */
export async function decodeDownloadError(error: unknown): Promise<unknown> {
  if (!error || typeof error !== 'object' || !('response' in error)) return error;
  const response = (error as {response?: {data?: unknown}}).response;
  if (!response || !(response.data instanceof Blob) || response.data.size > 65536) return error;
  try {
    const payload: unknown = JSON.parse(await response.data.text());
    if (payload && typeof payload === 'object' && 'detail' in payload) response.data = payload;
  } catch { /* Keep the normal fallback for unreadable or non-JSON errors. */ }
  return error;
}
