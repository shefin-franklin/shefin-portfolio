import { ImageResponse } from 'next/og';
import { getSite, offline } from '@/features/portfolio/public-site';
import { labels } from '../../../../server/src/shared/page-head';

// Next's image renderer downloads emoji from a CDN. Keep previews available
// during CDN outages without altering the original title, alt text or feed.
const segments = new Intl.Segmenter('en', { granularity: 'grapheme' });
function cardText(text: string, limit: number) {
  const glyphs = Array.from(segments.segment(text), ({ segment }) => segment).filter(
    (glyph) => !/[\p{Extended_Pictographic}\p{Emoji_Presentation}\u20e3]/u.test(glyph)
  );
  return (glyphs.slice(0, limit).join('').trim() + (glyphs.length > limit ? '…' : '')).trim();
}

export async function GET(_req: Request, { params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;
  const [section, slug] = parts;
  if (
    parts.length > 2 ||
    (section !== 'blog' && section !== 'projects' && section !== 'home') ||
    (section === 'home' && slug)
  )
    return new Response(null, { status: 404 });
  const site = await getSite(section, slug);
  if (site === offline || site.maintenance)
    return new Response(null, {
      status: 503,
      headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' }
    });
  const entries = section === 'home' ? [] : site[section];
  const item = slug ? entries.find((entry) => entry.slug === slug) : undefined;
  if (slug && !item)
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const home = section === 'home';
  const label = home ? 'Portfolio' : labels[section];
  const owner = cardText(site.name, 40);
  const title = cardText(item?.title ?? (home ? site.name : label), 140) || label;
  const subtitle = cardText(
    item?.summary ?? (home ? site.bio : (entries[0]?.title ?? '')),
    title.length > 85 ? 85 : 170
  );
  const caption = home
    ? site.degree + '  ·  ' + site.college
    : item
      ? item.tags?.split(',').slice(0, 3).join('  ·  ')
      : owner;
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
        padding: 64
      }}
    >
      <div style={{ display: 'flex', fontSize: 34, color: '#9bcfc2' }}>
        {item && owner ? owner + ' / ' + label : label}
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: title.length > 85 ? 42 : title.length > 44 ? 56 : 78,
          letterSpacing: -2,
          lineHeight: 1.12,
          wordBreak: 'break-word'
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div
          style={{
            display: 'flex',
            fontSize: 32,
            lineHeight: 1.3,
            color: '#dedbd6',
            wordBreak: 'break-word'
          }}
        >
          {subtitle}
        </div>
      )}
      {caption && (
        <div style={{ display: 'flex', fontSize: 27, color: '#c4bff8' }}>
          {cardText(caption, 68)}
        </div>
      )}
    </div>,
    { width: 1200, height: 630, headers: { 'Cache-Control': 'no-store' } }
  );
}
