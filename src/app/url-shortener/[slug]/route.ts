import { siteOrigin } from '@/app/site-origin';
import { resolveShortLink } from '@/features/shortener/resolve';
import { shortPath, shortSlug } from '../../../../server/src/shared/short-links';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ slug: string }> };
async function redirectLink(request: Request, { params }: Context) {
  const slug = (await params).slug.toLowerCase();
  const origin = await siteOrigin();
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow, noarchive'
  });
  const prefetch =
    request.headers.has('next-router-prefetch') ||
    /prefetch/i.test(request.headers.get('sec-purpose') || request.headers.get('purpose') || '');
  if (prefetch) return new Response(null, { status: 204, headers });
  const reviewed = new URL(request.url).searchParams.get('reviewed');
  const result = await resolveShortLink(slug, origin, request.method === 'GET', reviewed);
  if (result.url) {
    const gate = origin + shortPath + '/' + slug + '/preview';
    const next = result.redirect === 'countdown' ? gate + '?start=' + result.version : gate;
    headers.set('Location', !reviewed && result.redirect ? next : result.url);
    return new Response(null, { status: 302, headers });
  }
  if (request.method === 'HEAD' || !shortSlug.test(slug) || result.status >= 500)
    return new Response(
      request.method === 'HEAD'
        ? null
        : result.status === 404
          ? 'Link not found.'
          : 'Link unavailable. Please try again later.',
      { status: result.status, headers }
    );
  headers.set('Location', origin + shortPath + '/' + slug + '/preview');
  return new Response(null, { status: 302, headers });
}
export const GET = redirectLink;
export const HEAD = redirectLink;
