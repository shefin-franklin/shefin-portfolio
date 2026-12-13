import { apiOrigin } from '@/lib/api-origin';
import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
export async function backend<T>(path: string): Promise<T> {
  const jar = await cookies();
  const key = process.env.NODE_ENV === 'production' ? '__Host-dashboard' : 'dashboard';
  const session = jar.get(key)?.value;
  if (!session) redirect('/auth/sign-in');
  const res = await fetch(apiOrigin + '/api' + path, {
    cache: 'no-store',
    headers: { cookie: key + '=' + encodeURIComponent(session) }
  });
  if (res.status === 401) redirect('/auth/sign-in');
  if (res.status === 403) redirect('/access-denied');
  if (!res.ok && res.status !== 404) throw Error('Dashboard service unavailable');
  return res.json();
}
