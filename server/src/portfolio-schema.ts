import { z } from 'zod';

const line = z.string().trim().min(1).max(160);
const link = z.url({ protocol: /^https?$/ }).max(2048);
export const entrySchema = z.object({
  title: line,
  slug: z
    .string()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  summary: z.string().trim().min(1).max(500),
  content: z.string().trim().max(50000),
  url: z.union([link, z.literal('')]),
  coverImage: z.uuid().optional(),
  coverVariant: z.number().int().min(0).max(9999).optional(),
  cover: z
    .enum([
      'default',
      'studio',
      'print-studio',
      'print-switcher',
      'print-verification',
      'print-approval',
      'print-sync',
      'print-shapes',
      'print-archive',
      'print-sitemap',
      'print-accounts',
      'print-previews',
      'print-swatches',
      'print-addresses',
      'print-collaboration',
      'print-bookmarks',
      'print-artwork',
      'print-timer',
      'print-outage',
      'print-layout',
      'print-polling',
      'print-notebook',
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
    ])
    .optional(),
  tags: z.string().trim().max(180).optional(),
  date: z.iso.date().optional(),
  demo: z.union([link, z.literal('')]).optional(),
  published: z.boolean()
});
const entries = z
  .array(entrySchema)
  .max(100)
  .refine(
    (items) => new Set(items.map((item) => item.slug)).size === items.length,
    'Each slug must be unique within its section.'
  );
export const portfolioSchema = z.object({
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
