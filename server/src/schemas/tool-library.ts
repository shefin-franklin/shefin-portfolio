import { z } from 'zod';
import { labelLimit, libraryOrders, searchLimit } from '../shared/tool-library.ts';

const text = z
  .string()
  .trim()
  .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u);
export const label = text.max(labelLimit);
export const libraryFields = {
  member: z.string().regex(/^[a-f0-9]{64}$/),
  page: z.number().int().min(0).max(100000),
  search: text.max(searchLimit).default(''),
  order: z.enum(libraryOrders).default('newest')
};

export const renameFields = {
  member: libraryFields.member,
  previous: label,
  label
};
