import { ImageResponse } from 'next/og';
import { getBio } from '@/features/bio/public';
import { getSite } from '@/features/portfolio/public-site';
import { siteOrigin } from '@/lib/site-origin';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const builder = handle === 'builder';
  const page = builder ? null : await getBio(handle);
  if ((!page && !builder) || (await getSite('bio')).maintenance)
    return new Response(null, { status: 404 });
  const host = new URL(await siteOrigin()).host;
  const name = page?.name ?? 'Link in bio';
  const title = Array.from(name).length > 24 ? Array.from(name).slice(0, 23).join('') + '…' : name;
  const sun = '#fff1cc';
  const [sky, hill, land] = {
    sunset: ['#ffbd94', '#c5584b', '#6d3239'],
    forest: ['#b4d8be', '#46816b', '#1c453b'],
    tide: ['#9edbea', '#3a769b', '#163550'],
    orchid: ['#d5c5fb', '#9170c2', '#422756'],
    ink: ['#cccccc', '#666666', '#252525']
  }[page?.palette ?? 'sunset'];
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        position: 'relative',
        background: sky,
        color: land
      }}
    >
      <svg
        width='1200'
        height='630'
        viewBox='0 0 1200 630'
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <circle fill={sun} cx='952' cy='224' r='145' />
        <path fill={hill} d='M0 400L200 313L380 400L570 320L700 405L945 240L1200 386V630H0Z' />
        <path fill={land} d='M0 390Q180 343 400 446T790 455Q909 380 1200 348V630H0Z' />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', padding: 68 }}>
        <span style={{ fontSize: 32 }}>
          {host} / {builder ? 'Tools' : 'Links'}
        </span>
        <span style={{ fontSize: title.length > 16 ? 54 : 86, marginTop: 30, fontWeight: 700 }}>
          {title}
        </span>
        <span style={{ fontSize: 36, marginTop: 16 }}>
          {page ? '@' + page.handle : 'One page for all your links'}
        </span>
      </div>
    </div>,
    { width: 1200, height: 630, headers: { 'Cache-Control': 'private, no-store' } }
  );
}
