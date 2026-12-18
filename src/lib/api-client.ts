import { fetchResponse, readJson, responseError } from './http';
import { applicationHeaders } from '@/lib/applications';
// The frontend proxies these same-origin requests to Express.
// Requests are same-origin, so the auth session cookie goes along automatically.
const BASE_URL = '/api';

export { responseError } from './http';

export async function apiClient<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetchResponse(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: { ...applicationHeaders(), 'Content-Type': 'application/json', ...options?.headers }
  });

  if (!res.ok) throw await responseError(res);

  return readJson<T>(res);
}

/** Builds a query string from filters, skipping empty values. */
export function toSearchParams(filters: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  return params.toString();
}
