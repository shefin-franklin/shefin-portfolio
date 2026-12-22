import type { LibraryOptions } from '#shared/tool-library';
import { fetchResponse, readJson, responseError } from '@/lib/http';
import type { ShortLink } from '#shared/short-links';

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
type LinkPage = { items: ShortLink[]; more: boolean };
export const loadLinks = (
  member: string,
  page: number,
  options: LibraryOptions,
  signal: AbortSignal
) => request<LinkPage>('mine', { member, page, ...options, scope: 'all' }, signal);

export async function loadReceipt(member: string, slug: string, signal: AbortSignal) {
  const result = await request<LinkPage>(
    'mine',
    { member, page: 0, search: slug, exact: true },
    signal
  );
  return result.items[0] ?? null;
}
