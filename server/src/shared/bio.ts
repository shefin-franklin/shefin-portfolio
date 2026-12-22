import { z } from 'zod';
import { normalizeDestination } from './short-links.ts';

export const palettes = ['sunset', 'tide', 'orchid', 'forest', 'ink'] as const;
export const typefaces = ['sans', 'serif', 'mono'] as const;
export const backgrounds = ['landscape', 'gradient', 'plain'] as const;
export const reasons = ['Impersonation', 'Unsafe link', 'Spam', 'Harassment', 'Other'] as const;
export const handlePattern = /^(?=.{3,32}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const maxLinks = 16;
export const maxHandles = 10;
export const handleHint =
  'Use 3–32 lowercase letters or numbers with single hyphens between words.';
export type UsernameState = {
  handle?: string;
  version: number;
  blocked: boolean;
  published: boolean;
  status?: 'available' | 'taken' | 'reserved' | 'limited' | 'current';
};
export const handleSchema = z.string().regex(handlePattern);
const text = z
  .string()
  .trim()
  .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u);
const time = z.iso.datetime().nullable();
const link = z.strictObject({
  id: z.uuid(),
  label: text.min(1).max(60),
  url: z.string().trim().min(1).max(2048),
  enabled: z.boolean(),
  start: time,
  end: time
});

export const bioSchema = z.strictObject({
  handle: handleSchema,
  name: text.min(1).max(60),
  intro: z
    .string()
    .trim()
    .max(180)
    .regex(/^[^\p{Bidi_Control}]*$/u),
  photo: z
    .string()
    .max(100000)
    .regex(/^(?:data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[a-zA-Z0-9+/]+=*)?$/),
  palette: z.enum(palettes),
  font: z.enum(typefaces),
  background: z.enum(backgrounds),
  indexed: z.boolean(),
  links: z.array(link).max(maxLinks)
});

export type BioPage = z.infer<typeof bioSchema>;
export type BioLink = z.infer<typeof link>;
export type PublishedBio = Omit<BioPage, 'links'> & {
  links: Pick<BioLink, 'id' | 'label' | 'url'>[];
  revision: number;
  refreshAfterMs: number | null;
};
export type BioWorkspace = {
  draft: BioPage | null;
  revision?: number;
  version: number;
  handle?: string;
  published: boolean;
  blocked: boolean;
  views: number;
  clicks: Record<string, number>;
};
export type BioReport = {
  handle: string;
  name: string;
  blocked: boolean;
  reports: number;
  reason?: (typeof reasons)[number];
  version: number;
  published: boolean;
};

export function visibleLink(link: BioLink, now: number) {
  return (
    link.enabled &&
    (!link.start || Date.parse(link.start) <= now) &&
    (!link.end || Date.parse(link.end) > now)
  );
}

// A shared clock boundary keeps the editor and public view in sync without polling.
export function nextChange(links: BioLink[], now: number) {
  const times = links
    .filter((l) => l.enabled)
    .flatMap((l) => [l.start, l.end])
    .flatMap((t) => (t && Date.parse(t) > now ? [Date.parse(t) - now] : []));
  return times.length ? Math.min(...times) : null;
}

export function validateBio(page: BioPage, origin?: string) {
  if (!handlePattern.test(page.handle)) return handleHint;
  if (!page.name.trim()) return 'Add a display name.';
  const ids = new Set<string>();
  for (const [index, item] of page.links.entries()) {
    const prefix = 'Link ' + (index + 1);
    if (!item.label.trim()) return prefix + ' needs a title.';
    const normalized = normalizeDestination(item.url, origin);
    if (!normalized || normalized.length > 2048) return prefix + ' needs a public HTTPS address.';
    if (item.start && item.end && Date.parse(item.start) >= Date.parse(item.end))
      return prefix + ' must end after it starts.';
    if (ids.has(item.id)) return 'Each link needs a distinct ID.';
    ids.add(item.id);
  }
  if (!bioSchema.safeParse(page).success)
    return 'Check the length and characters in your profile and links.';
  return '';
}
