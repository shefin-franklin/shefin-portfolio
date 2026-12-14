import { ImageResponse } from 'next/og';
import { getPublishedSite } from '../../portfolio';

export async function GET(_req: Request, { params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;
  const [section, slug] = parts;
  if (parts.length > 2 || !['home', 'projects', 'blog'].includes(section))
    return new Response(null, { status: 404 });
  const site = await getPublishedSite();
  const item =
    section === 'projects' || section === 'blog'
      ? site[section].find((i) => i.slug === slug && i.published)
      : undefined;
  if (slug && !item) return new Response(null, { status: 404 });
  const label = section === 'home' ? 'Portfolio' : section === 'blog' ? 'Blog' : 'Projects';
  const title = item?.title ?? (section === 'home' ? site.name : label);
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
        {item?.tags?.split(',').slice(0, 3).join('  ·  ').slice(0, 55) ||
          'Web development  /  Design'}
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
