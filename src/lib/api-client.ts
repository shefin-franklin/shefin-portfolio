import { applicationHeaders } from '@/lib/applications';
// The frontend proxies these same-origin requests to Express.
// Requests are same-origin, so the auth session cookie goes along automatically.
const BASE_URL = '/api';

// Gateways sometimes return HTML. Never show the raw response to a dashboard user.
export async function responseError(
  res: Response,
  fallback = 'Request failed (' + res.status + ').'
) {
  const problem = await res.json().catch(() => null);
  const message = typeof problem?.error === 'string' ? problem.error : fallback;
  const id = res.status >= 500 && res.headers.get('X-Request-Id');
  return new Error(id ? message + ' Reference ' + id : message);
}

export async function apiClient<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers: { ...applicationHeaders(), 'Content-Type': 'application/json', ...options?.headers }
  });

  if (!res.ok) throw await responseError(res);

  return res.json() as Promise<T>;
}

/** Builds a query string from filters, skipping empty values. */
export function toSearchParams(filters: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  return params.toString();
}
