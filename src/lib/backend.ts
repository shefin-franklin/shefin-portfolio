import { apiOrigin } from '@/lib/api-origin';
import 'server-only';
import { fetchResponse, readJson, responseError } from './http';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { applicationCookie, type Application } from './applications';

async function request<T>(path: string, applicationId: string): Promise<T> {
  const jar = await cookies();
  const key = process.env.NODE_ENV === 'production' ? '__Host-dashboard' : 'dashboard';
  const session = jar.get(key)?.value;
  if (!session) redirect('/auth/sign-in');
  const res = await fetchResponse(apiOrigin + '/api' + path, {
    cache: 'no-store',
    headers: { cookie: key + '=' + encodeURIComponent(session), 'X-Application-Id': applicationId }
  });
  if (res.status === 401) redirect('/auth/sign-in');
  if (res.status === 403) redirect('/access-denied');
  // Only the product detail page expects a missing record as data.
  if (!res.ok && !(res.status === 404 && /^\/products\/\d+$/.test(path)))
    throw await responseError(res);
  return readJson<T>(res);
}

export const getApplications = cache(async () => {
  const apps = await request<Application[]>('/admin/applications', 'portfolio');
  if (!Array.isArray(apps) || apps[0]?.id !== 'portfolio')
    throw Error('Invalid application directory');
  const selected = (await cookies()).get(applicationCookie)?.value;
  const current = apps.find((app) => app.id === selected) ?? apps[0];
  return { apps, current };
});
// Portfolio is always present. Its reads can start alongside the application list.
// Resolve every other cookie against the authenticated directory before using it.
const currentId = cache(async () => {
  const selected = (await cookies()).get(applicationCookie)?.value;
  if (!selected || selected === 'portfolio') return 'portfolio';
  return (await getApplications()).current.id;
});

export async function requirePortfolio() {
  if ((await currentId()) !== 'portfolio') redirect('/admin/overview');
}

export async function backend<T>(path: string): Promise<T> {
  return request<T>(path, await currentId());
}
