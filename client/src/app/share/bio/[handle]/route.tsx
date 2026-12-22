import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { Landscape } from '@/features/bio/landscape';
import { Orbit } from '@/features/artwork/orbit';
import { SymbolArt } from '@/features/artwork/symbol';
import { getBio } from '@/features/bio/public';
import { getSite } from '@/features/portfolio/public-site';
import { siteOrigin } from '@/lib/site-origin';

export const dynamic = 'force-dynamic';

// Read locally once per worker. No external font requests during a crawler visit.
let fonts: ReturnType<typeof loadFonts> | undefined;
async function loadFonts() {
  const [medium, bold] = await Promise.all([
    readFile(join(process.cwd(), 'public/fonts/outfit/outfit-500.woff')),
    readFile(join(process.cwd(), 'public/fonts/outfit/outfit-700.woff'))
  ]);
  return [
    { name: 'Outfit', data: medium, weight: 500 as const },
    { name: 'Outfit', data: bold, weight: 700 as const }
  ];
}

// Only process the published data URLs. Convert browser WebP to PNG for
// next/og and fall back to a preset if a thumbnail is malformed.
async function artwork(value: string | undefined, width: number, height: number) {
  if (!value) return;
  try {
    const data = Buffer.from(value.split(',')[1], 'base64');
    const png = await sharp(data, { limitInputPixels: 1024 * 512 })
      .resize(width, height, { fit: 'cover' })
      .png()
      .toBuffer();
    return 'url(data:image/png;base64,' + png.toString('base64') + ')';
  } catch {
    return;
  }
}

// Render the bundled illustration once per worker. Uploaded images always win.
let twilight: Promise<string> | undefined;
async function twilightBanner() {
  const svg = await readFile(join(process.cwd(), 'public/profile-twilight.svg'));
  const png = await sharp(svg, { density: 144 }).resize(1200, 400).png().toBuffer();
  return 'url(data:image/png;base64,' + png.toString('base64') + ')';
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
  }[page?.palette ?? 'tide'];
  const colors = { sky, sun, ridge, hill, land };
  const name = page?.name ?? 'Link in bio';
  const chars = Array.from(name);
  const title = chars.length > 28 ? chars.slice(0, 27).join('').trimEnd() + '…' : name;
  // Estimate the occupied width so a long name stays readable at thumbnail size.
  const units = Array.from(title).reduce(
    (width, char) =>
      width + (/[ilI .,']/u.test(char) ? 0.32 : /[a-z0-9]/u.test(char) ? 0.58 : 0.94),
    0
  );
  const titleSize = Math.min(88, Math.floor(594 / units));
  const [photo, uploaded, typefaces] = await Promise.all([
    artwork(page?.photo, 196, 196),
    artwork(page?.banner, 1200, 400),
    (fonts ??= loadFonts())
  ]);
  const background = page?.background ?? 'orbit';
  const banner =
    uploaded ?? (background === 'twilight' ? await (twilight ??= twilightBanner()) : undefined);
  const ink = '#121417';
  const host = new URL(origin).hostname.replace(/^www\./, '');
  // Centre the logo, title and handle so they survive a square thumbnail crop.
  const preview = new ImageResponse(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        flexDirection: 'column',
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundColor: paper,
        color: ink,
        fontFamily: 'Outfit',
        fontWeight: 500
      }}
    >
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          top: 0,
          left: 0,
          width: 1200,
          height: 400,
          backgroundColor: background === 'plain' && !banner ? paper : sky,
          ...(banner
            ? { backgroundImage: banner, backgroundSize: '1200px 400px' }
            : background === 'gradient'
              ? {
                  backgroundImage: 'linear-gradient(120deg, ' + hill + ', ' + sky + ', ' + sun + ')'
                }
              : {})
        }}
      >
        {!banner && background === 'orbit' && <Orbit colors={colors} />}
        {!banner && background === 'landscape' && <Landscape colors={colors} />}
      </div>
      <svg
        width='1200'
        height='160'
        viewBox='0 0 1200 160'
        style={{ position: 'absolute', left: 0, top: 245 }}
      >
        <path fill={paper} d='M0 135Q148 135 320 73C528 0 672 0 880 73Q1052 135 1200 135V160H0Z' />
      </svg>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 216,
          height: 216,
          marginTop: 143,
          borderRadius: 69,
          backgroundColor: paper
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 196,
            height: 196,
            borderRadius: 60,
            overflow: 'hidden',
            ...(photo && { backgroundImage: photo, backgroundSize: '196px 196px' }),
            backgroundColor: ink,
            color: paper,
            fontSize: 80,
            fontWeight: 700
          }}
        >
          {photo ? null : (
            <SymbolArt name={name} logo={page ? page.logo : 'brand'} ink={paper} size={128} />
          )}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          height: 112,
          alignItems: 'center',
          fontWeight: 700,
          letterSpacing: -titleSize * 0.025,
          fontSize: titleSize
        }}
      >
        {title}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: land,
          fontSize: page && page.handle.length > 22 ? 33 : 43,
          letterSpacing: -0.7
        }}
      >
        {page ? '@' + page.handle : 'One page for all your links'}
      </div>
      <div
        style={{
          position: 'absolute',
          display: 'flex',
          alignItems: 'center',
          bottom: 31,
          fontSize: 27,
          color: land,
          opacity: 0.85
        }}
      >
        <svg
          width='26'
          height='26'
          viewBox='0 0 24 24'
          fill='none'
          stroke={land}
          strokeWidth='2'
          strokeLinecap='round'
          style={{ marginRight: 10 }}
        >
          <path d='M10 14l4-4M9 6l2-2a6 6 0 0 1 9 9l-2 2M15 18l-2 2a6 6 0 0 1-9-9l2-2' />
        </svg>
        {host}
      </div>
    </div>,
    { width: 1200, height: 630, fonts: typefaces }
  );
  // Recompress photo-heavy cards for messaging clients with thumbnail byte limits.
  const data = await preview.arrayBuffer();
  const body =
    data.byteLength > 280000
      ? new Uint8Array(await sharp(data).png({ palette: true, quality: 85 }).toBuffer())
      : data;
  return new Response(body, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-store' }
  });
}
