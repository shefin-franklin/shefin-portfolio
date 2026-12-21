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
  expires: z.iso.datetime().nullable(),
  limit: z.number().int().min(1).max(1000000).nullable()
});
export const listing = z.strictObject({
  member,
  exact: z.boolean().optional(),
  page: z.number().int().min(0).max(100000),
  search: z
    .string()
    .trim()
    .max(48)
    .regex(/^[a-z0-9-]*$/)
});
const identity = z.strictObject({ slug, version: z.number().int().min(1) });
export const change = z.discriminatedUnion('action', [
  identity.extend({ action: z.literal('edit'), destination, redirect }),
  identity.extend({ action: z.literal('pause'), paused: z.boolean() }),
  identity.extend({ action: z.literal('delete') })
]);
