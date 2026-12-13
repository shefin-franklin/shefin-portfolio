import { apiOrigin } from '@/lib/api-origin';
import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { applicationCookie, type Application } from './applications';

async function request<T>(path: string, applicationId: string): Promise<T> {
  const jar = await cookies();
  const key = process.env.NODE_ENV === 'production' ? '__Host-dashboard' : 'dashboard';
  const session = jar.get(key)?.value;
  if (!session) redirect('/auth/sign-in');
  const res = await fetch(apiOrigin + '/api' + path, {
    cache: 'no-store',
    headers: { cookie: key + '=' + encodeURIComponent(session), 'X-Application-Id': applicationId }
  });
  if (res.status === 401) redirect('/auth/sign-in');
  if (res.status === 403) redirect('/access-denied');
  if (!res.ok && res.status !== 404) throw Error('Dashboard service unavailable');
  return res.json();
}

export const getApplications = cache(async () => {
  const apps = await request<Application[]>('/admin/applications', 'portfolio');
  const selected = (await cookies()).get(applicationCookie)?.value;
  const current = apps.find((app) => app.id === selected) ?? apps[0];
  return { apps, current };
});
export async function backend<T>(path: string): Promise<T> {
  const { current } = await getApplications();
  return request<T>(path, current.id);
}
