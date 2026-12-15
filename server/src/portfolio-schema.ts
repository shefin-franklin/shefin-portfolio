import { z } from 'zod';

const line = z.string().trim().min(1).max(160);
const link = z.url({ protocol: /^https?$/ }).max(2048);
// Map retired artwork to built-in illustrations when reading older portfolios.
const legacyCovers = {
  'print-studio': 'code',
  'print-switcher': 'workspace',
  'print-verification': 'mail',
  'print-approval': 'tiles',
  'print-sync': 'cloud',
  'print-shapes': 'orbit',
  'print-archive': 'links',
  'print-sitemap': 'network',
  'print-accounts': 'database',
  'print-previews': 'landscape',
  'print-swatches': 'palette',
  'print-addresses': 'links',
  'print-collaboration': 'workspace',
  'print-bookmarks': 'tiles',
  'print-artwork': 'landscape',
  'print-timer': 'mail',
  'print-outage': 'network',
  'print-layout': 'code',
  'print-polling': 'cloud',
  'print-notebook': 'waves',
  studio: 'code'
} as const;
export const illustrationSchema = z.enum([
  'default',
  'code',
  'workspace',
  'mail',
  'palette',
  'links',
  'landscape',
  'orbit',
  'tiles',
  'waves',
  'cloud',
  'database',
  'network'
]);
const coverSchema = z.union([
  illustrationSchema,
  z
    .enum(Object.keys(legacyCovers) as (keyof typeof legacyCovers)[])
    .transform((key) => legacyCovers[key])
]);
export const entrySchema = z.object({
  title: line,
  slug: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  summary: z.string().trim().min(1).max(500),
  content: z.string().trim().max(50000),
  url: z.union([link, z.literal('')]),
  coverVariant: z.number().int().min(0).max(9999).optional(),
  cover: coverSchema.optional(),
  tags: z.string().trim().max(180).optional(),
  date: z.iso.date().optional(),
  demo: z.union([link, z.literal('')]).optional(),
  publishAt: z.iso.datetime({ precision: 3 }).optional(),
  published: z.boolean()
});
const entries = z
  .array(entrySchema)
  .max(100)
  .refine(
    (items) => new Set(items.map((item) => item.slug)).size === items.length,
    'Each slug must be unique within its section.'
  )
  .transform((items) => {
    // A draft has no publication time, including after a bulk edit or restore.
    for (const entry of items) if (!entry.published) delete entry.publishAt;
    return items;
  });
export const portfolioSchema = z.object({
  maintenance: z.boolean().default(false),
  revision: z.int().nonnegative(),
  name: line,
  bio: z.string().trim().min(1).max(1000),
  github: link,
  college: line,
  degree: line,
  contact: line,
  contactUrl: z.union([
    link,
    z
      .string()
      .regex(/^mailto:[^\s@]+@[^\s@]+$/)
      .max(320)
  ]),
  projects: entries,
  blog: entries
});
export type Portfolio = z.infer<typeof portfolioSchema>;
