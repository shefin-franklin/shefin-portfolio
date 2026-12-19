import { fetchResponse, readJson, responseError } from '@/lib/http';
import type { ShortLink } from '../../../server/src/shared/short-links';

export type Created = { link: ShortLink; key?: string };
export async function request<T>(action: string, body?: object, signal?: AbortSignal) {
  const response = await fetchResponse('/api/short-links/' + action, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (!response.ok) throw await responseError(response);
  return response.status === 204 ? (undefined as T) : readJson<T>(response);
}
export const loadLinks = (
  member: string,
  page: number,
  search: string,
  exact = false,
  signal?: AbortSignal
) =>
  request<{ items: ShortLink[]; more: boolean }>('mine', { member, page, search, exact }, signal);
