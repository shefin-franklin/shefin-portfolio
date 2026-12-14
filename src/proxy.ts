import { apiOrigin } from '@/lib/api-origin';
import { NextResponse, type NextRequest } from 'next/server';
export async function proxy(req: NextRequest) {
  const key = process.env.NODE_ENV === 'production' ? '__Host-dashboard' : 'dashboard';
  const session = req.cookies.get(key)?.value;
  if (session) {
    const res = await fetch(apiOrigin + '/api/admin/session', {
      headers: { cookie: key + '=' + encodeURIComponent(session) },
      cache: 'no-store'
    });
    if (res.ok) {
      const role = res.headers.get('X-Portfolio-Role');
      const path = req.nextUrl.pathname;
      if (role === 'Admin' && path.startsWith('/admin/authentication'))
        return NextResponse.redirect(new URL('/admin', req.url));
      if (
        role !== 'Owner' &&
        role !== 'Admin' &&
        path !== '/admin/reviews' &&
        !(path === '/admin/blog' && (role === 'Editor' || role === 'Blog editor')) &&
        !(path === '/admin/projects' && (role === 'Editor' || role === 'Projects editor'))
      )
        return NextResponse.redirect(new URL('/admin/reviews', req.url));
      return NextResponse.next();
    }
    if (res.status === 403) return NextResponse.redirect(new URL('/access-denied', req.url));
  }
  return NextResponse.redirect(new URL('/auth/sign-in', req.url));
}
export const config = { matcher: ['/admin/:path*'] };
