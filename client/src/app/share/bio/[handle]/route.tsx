import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { Landscape } from '@/features/bio/landscape';
import { getBio } from '@/features/bio/public';
import { getSite } from '@/features/portfolio/public-site';
import { siteOrigin } from '@/lib/site-origin';

export const dynamic = 'force-dynamic';

// Only decode the small, published thumbnail. The image renderer accepts PNG
// but not every browser's WebP output. A bad upload falls back to initials.
async function portrait(photo?: string) {
  if (!photo) return;
  try {
    const data = Buffer.from(photo.split(',')[1], 'base64');
    const avatar = await sharp(data, { limitInputPixels: 512 * 512 })
      .resize(200, 200, { fit: 'cover' })
      .png()
      .toBuffer();
    return 'url(data:image/png;base64,' + avatar.toString('base64') + ')';
  } catch {
    return;
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const builder = handle === 'builder';
  const [page, site, origin] = await Promise.all([
    builder ? null : getBio(handle),
    getSite('bio'),
    siteOrigin()
  ]);
  if ((!page && !builder) || site.maintenance) return new Response(null, { status: 404 });
  const [sky, sun, ridge, hill, land, paper] = {
    sunset: ['#ffbd94', '#fff0b9', '#ee9067', '#c5584b', '#6d3239', '#fff6ee'],
    forest: ['#b4d8be', '#fdf2be', '#8bb39a', '#46816b', '#1c453b', '#f5f8ed'],
    tide: ['#9edbea', '#fff6dc', '#68adc6', '#3a769b', '#163550', '#f1f9ff'],
    orchid: ['#d5c5fb', '#ffe9fd', '#b999e6', '#9170c2', '#422756', '#faf4ff'],
    ink: ['#c9c9c9', '#ffffff', '#aaaaaa', '#666666', '#252525', '#f8f8f8']
  }[page?.palette ?? 'sunset'];
  const name = page?.name ?? 'Link in bio';
  const chars = Array.from(name);
  const title = chars.length > 26 ? chars.slice(0, 25).join('') + '…' : name;
  const photo = await portrait(page?.photo);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
  // Keep the avatar and main text centred for square chat thumbnails.
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        position: 'relative',
        backgroundColor: paper,
        color: land
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 1200,
          height: 290,
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        <div style={{ display: 'flex', position: 'absolute', top: -56, left: 0 }}>
          <Landscape colors={{ sky, sun, ridge, hill, land }} />
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 210,
          height: 210,
          marginTop: -118,
          backgroundColor: paper,
          borderRadius: 105
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 188,
            height: 188,
            borderRadius: 94,
            ...(photo && { backgroundImage: photo }),
            backgroundSize: '188px 188px',
            backgroundColor: land,
            color: paper,
            fontSize: 78,
            fontWeight: 700
          }}
        >
          {photo ? '' : initials}
        </div>
      </div>
      <div
        style={{
          fontSize: Math.min(76, Math.floor(1000 / Math.min(26, chars.length))),
          marginTop: 10,
          letterSpacing: -2,
          fontWeight: 700
        }}
      >
        {title}
      </div>
      <div style={{ fontSize: page && page.handle.length > 22 ? 34 : 42, marginTop: 8 }}>
        {page ? '@' + page.handle : 'One page for all your links'}
      </div>
      <div
        style={{ display: 'flex', position: 'absolute', bottom: 24, fontSize: 26, opacity: 0.78 }}
      >
        {new URL(origin).hostname.replace(/^www\./, '')}
      </div>
    </div>,
    { width: 1200, height: 630, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
