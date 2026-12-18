import { dashboardUnavailable } from '@/lib/dashboard-unavailable';
import { isAdmin } from '../server/src/workflow';
import { fetchResponse } from '@/lib/http';
import { apiOrigin } from '@/lib/api-origin';
import { NextResponse, type NextRequest } from 'next/server';
export async function proxy(req: NextRequest) {
  const key = process.env.NODE_ENV === 'production' ? '__Host-dashboard' : 'dashboard';
  const session = req.cookies.get(key)?.value;
  if (session) {
    const res = await fetchResponse(
      apiOrigin + '/api/admin/session',
      {
        headers: { cookie: key + '=' + encodeURIComponent(session) },
        cache: 'no-store'
      },
      8000
    ).catch(() => null);
    if (res?.ok && isAdmin(res.headers.get('X-Portfolio-Role'))) return NextResponse.next();
    if (res?.status === 403) return NextResponse.redirect(new URL('/access-denied', req.url), 303);
    // Fail closed while preserving the original URL and session for retry.
    if (res?.status !== 401) return dashboardUnavailable();
  }
  return NextResponse.redirect(new URL('/auth/sign-in', req.url), 303);
}
export const config = { matcher: ['/admin/:path*'] };
