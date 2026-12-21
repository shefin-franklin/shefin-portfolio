import { z } from 'zod';

const line = z.string().trim().min(1).max(160);
const link = z.url({ protocol: /^https?$/ }).max(2048);
// Only missing fields on older portfolios get this URL. An empty value hides LinkedIn.
export const defaultLinkedIn = 'https://www.linkedin.com/in/shefin-franklin/';
export const maxSocialLinks = 6;

function parseUrl(value: string) {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}
function linkedinProfile(value: string) {
  // LinkedIn's public settings also display this address without the scheme.
  const url = parseUrl(
    /^(?:www\.|[a-z]{2}\.)?linkedin\.com\//i.test(value) ? 'https://' + value : value
  );
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !/^(?:www\.|[a-z]{2}\.)?linkedin\.com$/.test(url.hostname) ||
    !/^\/in\/[^/]+\/?$/.test(url.pathname)
  )
    return;
  // Keep shared profile links free of tracking and language parameters.
  const profile = 'https://www.linkedin.com' + url.pathname.replace(/\/$/, '') + '/';
  if (profile.length <= 2048 && !/%(?:20|2f|5c)/i.test(url.pathname)) return profile;
}

const linkedin = z
  .string()
  .trim()
  .max(2048)
  .transform((value, ctx) => {
    if (!value) return '';
    const profile = linkedinProfile(value);
    if (profile) return profile;
    ctx.addIssue({
      code: 'custom',
      message: 'Use a public profile URL such as https://www.linkedin.com/in/your-name/.'
    });
    return z.NEVER;
  });
const socialLinks = z
  .array(
    z.object({
      label: z.string().trim().min(1, 'Enter a profile name.').max(40),
      url: z
        .url({ protocol: /^https$/, error: 'Enter an HTTPS profile URL.' })
        .max(2048)
        .refine((value) => {
          const url = parseUrl(value);
          return url && !url.username && !url.password;
        }, 'Use a public URL without credentials.')
    })
  )
  .max(maxSocialLinks);

function profileKey(url: string) {
  return (linkedinProfile(url) ?? parseUrl(url)?.href ?? url).replace(/\/$/, '');
}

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
  'qr',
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
// Older documents keep the regular site until an administrator opts in.
export const supportSchema = z.strictObject({ enabled: z.boolean(), ai: z.boolean() });
export const defaultSupport = { enabled: true, ai: false };
export const christmasSchema = z.strictObject({ enabled: z.boolean(), snow: z.boolean() });
export const defaultChristmas = { enabled: false, snow: true };
export const portfolioSchema = z.object({
  support: supportSchema.default(defaultSupport),
  christmas: christmasSchema.default(defaultChristmas),
  maintenance: z.boolean().default(false),
  revision: z.int().nonnegative(),
  name: line,
  bio: z.string().trim().min(1).max(1000),
  github: z.union([link, z.literal('')]),
  linkedin: linkedin.default(defaultLinkedIn),
  socialLinks: socialLinks.default([]),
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

// Preserve the primary contact label when it points to one of the public profiles.
export function profileLinks(
  site: Pick<Portfolio, 'github' | 'linkedin' | 'socialLinks'>,
  exclude?: string
) {
  const seen = new Set(exclude ? [profileKey(exclude)] : []);
  return [
    { label: 'GitHub', url: site.github },
    { label: 'LinkedIn', url: site.linkedin },
    ...site.socialLinks
  ].filter(({ url }) => {
    if (!url) return false;
    const key = profileKey(url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
