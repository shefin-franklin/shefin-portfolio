import { z } from 'zod';
import { discovery } from '../../../server/src/shared/discovery';
import { portfolioSchema } from '../../../server/src/portfolio-schema';
import { fetchResponse } from '@/lib/http';
import { apiOrigin } from '@/lib/api-origin';
import { siteOrigin } from '@/app/site-origin';

const summary = z.object({
  title: z.string(),
  summary: z.string(),
  date: z.iso.date().optional(),
  topics: z.array(z.string()).optional()
});

const indexSchema = z.object({
  name: z.string().min(1),
  pages: z
    .array(
      z.object({
        path: z.string().regex(/^\/(?:(?:blog|projects)(?:\/[a-z0-9-]+)?)?$/),
        modified: z.iso.datetime().optional()
      })
    )
    .min(3),
  posts: z.array(summary.extend({ path: z.string().regex(/^\/blog\/[a-z0-9-]+$/) })),
  // Older compact indexes only supplied the author's name, paths and RSS summaries.
  profile: z
    .object({
      bio: z.string(),
      college: z.string(),
      degree: z.string(),
      links: z
        .array(z.object({ label: z.string(), url: z.url({ protocol: /^https?$/ }) }))
        .optional()
    })
    .optional(),
  projects: z
    .array(summary.extend({ path: z.string().regex(/^\/projects\/[a-z0-9-]+$/) }))
    .optional()
});

export type DiscoveryIndex = z.infer<typeof indexSchema>;

/** During a rolling upgrade older APIs return the full public portfolio for unknown views. */
async function readIndex() {
  const response = await fetchResponse(
    apiOrigin + '/api/portfolio?view=discovery',
    { cache: 'no-store' },
    4000
  );
  if (!response.ok) return null;
  const data = await response.json();
  const current = indexSchema.safeParse(data);
  if (current.success) return current.data;
  const legacy = portfolioSchema.parse(data);
  if (legacy.maintenance) return null;
  return discovery(legacy);
}

/** Preserve valid XML even for pasted user text containing markup or control characters. */
export function xml(text: string) {
  return text
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** A transient outage must never replace a crawler's last good index with an empty one. */
export async function discoveryResponse(
  type: 'application/xml' | 'application/rss+xml' | 'text/plain',
  render: (origin: string, index: DiscoveryIndex) => string
) {
  const [origin, index] = await Promise.all([siteOrigin(), readIndex().catch(() => null)]);
  const headers = { 'Cache-Control': 'no-store' };
  if (!index)
    return new Response('Please retry shortly.', {
      status: 503,
      headers: { ...headers, 'Retry-After': '60' }
    });
  const prefix = type === 'text/plain' ? '' : '<?xml version="1.0" encoding="UTF-8"?>\n';
  return new Response(prefix + render(origin, index), {
    headers: { ...headers, 'Content-Type': type + '; charset=utf-8' }
  });
}
