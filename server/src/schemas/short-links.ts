import { libraryFields, label, renameFields } from './tool-library.ts';
import { linkFilters } from '../shared/tool-library.ts';
import { z } from 'zod';
import { redirectModes, shortSlug } from '../shared/short-links.ts';

export const slug = z.string().trim().toLowerCase().regex(shortSlug);
const destination = z.string().trim().min(1).max(4096);
export const member = z.string().regex(/^[a-f0-9]{64}$/);
export const guest = z.strictObject({ destination });
const redirect = z.enum(redirectModes).optional();
export const custom = guest.extend({
  redirect,
  member,
  slug: slug.optional(),
  label: label.optional(),
  expires: z.iso.datetime().nullable(),
  limit: z.number().int().min(1).max(1000000).nullable()
});
export const listing = z.strictObject({
  ...libraryFields,
  filter: z.enum(linkFilters).default('all'),
  scope: z.enum(['slug', 'all']).default('slug'),
  exact: z.boolean().optional()
});
export const rename = z.strictObject({ ...renameFields, slug });
const identity = z.strictObject({ slug, version: z.number().int().min(1) });
export const change = z.discriminatedUnion('action', [
  identity.extend({ action: z.literal('edit'), destination, redirect }),
  identity.extend({ action: z.literal('pause'), paused: z.boolean() }),
  identity.extend({ action: z.literal('delete') })
]);
