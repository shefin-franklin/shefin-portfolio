import type { Portfolio } from '../../../server/src/portfolio-schema';

export type Section = 'blog' | 'projects';
export type Entry = Portfolio['blog'][number];

// A portable seed keeps cards identical to the full page without shipping article text.
export function coverSeed({
  title,
  summary,
  content,
  tags
}: Pick<Entry, 'title' | 'summary' | 'content' | 'tags'>) {
  const text = [title, summary, tags, content].map((value) => value?.trim() ?? '').join('\n');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}
export const prints = {
  'print-studio': /\b(?:portfolio)\b/i,
  'print-switcher': /\b(?:workspace|switcher|applications?)\b/i,
  'print-verification': /\b(?:verification|security|passwords?)\b/i,
  'print-approval': /\b(?:review|approval|editorial)\b/i,
  'print-sync': /\b(?:updates?|sync|realtime)\b/i,
  'print-shapes': /\b(?:illustrations?|svg|geometric)\b/i,
  'print-archive': /\b(?:archive|catalogue)\b/i,
  'print-sitemap': /\b(?:sitemaps?|seo)\b/i,
  'print-accounts': /\b(?:directory|accounts?|profiles?)\b/i,
  'print-previews': /\b(?:social|previews?)\b/i,
  'print-swatches': /\b(?:palettes?|colou?rs?|themes?)\b/i,
  'print-addresses': /\b(?:slugs?|urls?|links?)\b/i,
  'print-collaboration': /\b(?:editors?|collaboration|conflict)\b/i,
  'print-bookmarks': /\b(?:bookmarks?|search|filters?)\b/i,
  'print-artwork': /\b(?:drawing|illustrators?|artwork)\b/i,
  'print-timer': /\b(?:sign.up|resend|timer)\b/i,
  'print-outage': /\b(?:outages?|errors?|unavailable)\b/i,
  'print-layout': /\b(?:layout|responsive|accessibility)\b/i,
  'print-polling': /\b(?:polling|refresh)\b/i,
  'print-notebook': /\b(?:notes?|writing|documentation)\b/i
} satisfies Partial<Record<NonNullable<Entry['cover']>, RegExp>>;
export const printKeys = Object.keys(prints) as (keyof typeof prints)[];
const themes: [NonNullable<Entry['cover']>, RegExp][] = [
  ...printKeys.map((key): [typeof key, RegExp] => [key, prints[key]]),
  ['palette', /\b(palettes?|colou?rs?|themes?|typography|figma|design)\b/i],
  ['mail', /\b(e?mail|passwords?|verification|authentication|inbox|login|oauth|sign.in)\b/i],
  ['links', /\b(urls?|links?|slugs?|routing|redirects?|navigation|seo)\b/i],
  ['network', /\b(ai|machine learning|models?|agents?|neural|networks?|llm|chatbots?)\b/i],
  ['cloud', /\b(cloud|hosting|deploy(?:ment|ing)?|aws|docker|vercel|kubernetes|devops|sync)\b/i],
  ['workspace', /\b(analytics|dashboard|workspace|reports?|metrics|charts?)\b/i],
  ['database', /\b(data|database[s]?|mongo(?:db)?|postgres(?:ql)?|sql|redis|storage|queries)\b/i],
  [
    'code',
    /\b(react|next\.?js|typescript|javascript|python|coding|code|programming|apis?|developer)\b/i
  ],
  ['landscape', /\b(nature|travel|mountains?|journey|outdoors?)\b/i]
];
export function recommendCover(item: Entry) {
  const fields = [item.title, item.tags ?? '', item.summary, item.slug, item.content];
  const weights = [16, 2, 4, 1, 8];
  let best = 0,
    kind: Entry['cover'];
  for (const [candidate, pattern] of themes) {
    const score = fields.reduce(
      (total, field, i) => total + (pattern.test(field) ? weights[i] : 0),
      0
    );
    if (score > best) {
      best = score;
      kind = candidate;
    }
  }
  return kind;
}
export function summarize(item: Entry) {
  const { slug, title, summary, tags, date, cover, content, coverVariant } = item;
  const topics = Array.from(
    new Set(
      tags
        ?.split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
  const words = (summary + ' ' + content).trim().split(/\s+/).length;
  return {
    slug,
    title,
    summary,
    topics,
    date,
    cover,
    coverImage: item.coverImage,
    coverVariant,
    recommendation: recommendCover(item),
    seed: coverSeed(item),
    minutes: Math.ceil(words / 220)
  };
}
export type Summary = ReturnType<typeof summarize>;

export function postDate(date: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(date));
}
