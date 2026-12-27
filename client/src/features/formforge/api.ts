import { fetchResponse, readJson, responseError } from '@/lib/http';

export async function api<T>(path: string, member?: string, body?: object, signal?: AbortSignal) {
  const response = await fetchResponse('/api/' + path + (member ? '?member=' + member : ''), {
    cache: 'no-store',
    signal,
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  });
  if (!response.ok) throw await responseError(response);
  return readJson<T>(response);
}
export const text = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value.join(', ') : (value ?? '');
