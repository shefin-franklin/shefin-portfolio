import { ImageResponse } from 'next/og';
import { siteOrigin } from '@/lib/site-origin';
import { LinkArt } from '@/features/shortener/art';
import { resolveShortLink } from '@/features/shortener/resolve';

export const dynamic = 'force-dynamic';

// Use only our own artwork and the public host. Never download an untrusted
// page or include private paths, fragments or query strings in an image.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const origin = await siteOrigin();
  const result = await resolveShortLink(slug, origin, false);
  if (!result.url) return new Response(null, { status: result.status >= 500 ? 503 : 404 });
  const host = new URL(result.url).hostname;
  const display = host.length <= 36 ? host : host.slice(0, 12) + '…' + host.slice(-22);
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        background: '#a1cebf',
        color: '#22232c'
      }}
    >
      <div style={{ fontSize: 32 }}>{new URL(origin).hostname + ' / URL shortener'}</div>
      <div style={{ display: 'flex', width: 600, height: 300, margin: '18px 0' }}>
        <LinkArt width={600} />
      </div>
      <div style={{ fontSize: display.length > 23 ? 48 : 72, fontWeight: 700 }}>{display}</div>
      <div style={{ fontSize: 32, marginTop: 20 }}>{'/' + slug}</div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }
    }
  );
}
