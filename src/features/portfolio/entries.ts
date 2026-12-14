import type { Portfolio } from '../../../server/src/portfolio-schema';

export type Section = 'blog' | 'projects';
export type Entry = Portfolio['blog'][number];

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
  return { slug, title, summary, topics, date, cover, minutes: Math.ceil(words / 220) };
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
