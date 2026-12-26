import { z } from 'zod';
import { entrySchema, portfolioSchema, illustrationSchema } from '#shared/portfolio-schema';
import type { PublicView, VisiblePage } from '#shared/public-page';

const links = z
  .array(
    z.object({
      label: z.string().max(40),
      url: z.url({ protocol: /^https?$/ }).max(2048)
    })
  )
  .max(8);
const profile = portfolioSchema
  .omit({
    blog: true,
    projects: true,
    revision: true,
    maintenance: true,
    linkedin: true,
    socialLinks: true
  })
  .extend({ links, otherLinks: links });
const card = entrySchema
  .pick({
    slug: true,
    title: true,
    summary: true,
    date: true,
    cover: true,
    coverVariant: true
  })
  .extend({
    topics: z.array(z.string().max(180)).max(180),
    hasDemo: z.boolean().default(false),
    hasSource: z.boolean().default(false),
    minutes: z.int().positive(),
    seed: z.uint32(),
    recommendation: illustrationSchema.optional()
  })
  .transform((card) => ({
    date: undefined,
    cover: undefined,
    coverVariant: undefined,
    recommendation: undefined,
    ...card
  }));
const base = z.object({
  profile,
  revision: portfolioSchema.shape.revision,
  modified: z.iso.datetime().optional()
});
const home = base.extend({
  kind: z.literal('home'),
  blog: z.array(card).max(3),
  projects: z.array(card).max(3)
});
const list = base.extend({
  kind: z.literal('list'),
  section: z.enum(['blog', 'projects']),
  items: z.array(card).max(100)
});

// Reject a mismatched response instead of placing the wrong cards at a canonical URL.
export function parseCards(view: PublicView, data: unknown): VisiblePage {
  if (view === 'home') return { modified: undefined, ...home.parse(data) };
  const page = list.parse(data);
  if (page.section !== view) throw Error('Unexpected portfolio section');
  return { modified: undefined, ...page };
}
