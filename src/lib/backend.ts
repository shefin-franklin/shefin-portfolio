import { apiOrigin } from '@/lib/api-origin';
import 'server-only';
import { fetchResponse, readJson, responseError } from './http';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { portfolioApp } from './applications';

export async function backend<T>(path: string): Promise<T> {
  const jar = await cookies();
  const key = process.env.NODE_ENV === 'production' ? '__Host-dashboard' : 'dashboard';
  const session = jar.get(key)?.value;
  if (!session) redirect('/auth/sign-in');
  const res = await fetchResponse(apiOrigin + '/api' + path, {
    cache: 'no-store',
    headers: {
      cookie: key + '=' + encodeURIComponent(session),
      'X-Application-Id': portfolioApp.id
    }
  });
  if (res.status === 401) redirect('/auth/sign-in');
  if (res.status === 403) redirect('/access-denied');
  // Only the product detail page expects a missing record as data.
  if (!res.ok && !(res.status === 404 && /^\/products\/\d+$/.test(path)))
    throw await responseError(res);
  return readJson<T>(res);
}
