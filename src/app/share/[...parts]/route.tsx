import { ImageResponse } from 'next/og';
import { getPublishedSite } from '@/features/portfolio/public-site';
import { pagePreviews } from '@/features/portfolio/previews';

export async function GET(_req: Request, { params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;
  const [section, slug] = parts;
  if (!slug && (section === 'home' || section === 'blog' || section === 'projects'))
    return new Response(null, { status: 308, headers: { Location: pagePreviews[section].wide } });
  if (parts.length > 2 || (section !== 'blog' && section !== 'projects'))
    return new Response(null, { status: 404 });
  const site = await getPublishedSite(section, slug).catch(() => null);
  if (!site || site.maintenance)
    return new Response(null, {
      status: 503,
      headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' }
    });
  const item = site[section].find((i) => i.slug === slug && i.published);
  if (!item) return new Response(null, { status: 404 });
  const label = section === 'blog' ? 'Blog' : 'Projects';
  const title = item.title;
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        background: '#151515',
        color: '#fff7e4',
        padding: 72
      }}
    >
      <div style={{ display: 'flex', fontSize: 34, color: '#9bcfc2' }}>
        {site.name} / {label}
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: title.length > 85 ? 50 : 76,
          letterSpacing: -2,
          lineHeight: 1.12,
          wordBreak: 'break-word'
        }}
      >
        {title}
      </div>
      <div style={{ display: 'flex', fontSize: 30, color: '#c4bff8' }}>
        {item.tags?.split(',').slice(0, 3).join('  ·  ').slice(0, 55) ||
          'Web development  /  Design'}
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
