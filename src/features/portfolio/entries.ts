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
export function summarize({ slug, title, summary, tags, date, cover, content }: Entry) {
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
    seed: coverSeed({ title, summary, content, tags }),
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
