import { z } from 'zod';
export const maxItems = 40;
const text = (length: number) =>
  z
    .string()
    .max(length)
    .regex(/^[^\r\n]*$/);
const party = z.object({ name: text(65), address: text(110), gstin: text(15) });
const date = z.union([z.literal(''), z.iso.date()]);
const numeric = text(30).regex(/^(?:-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?)?$/);
const draft = z.object({
  version: z.literal(1),
  seller: party,
  client: party,
  number: text(16),
  place: text(55),
  inter: z.boolean(),
  date,
  due: date,
  items: z
    .array(
      z.object({
        description: text(55),
        code: text(8),
        quantity: numeric,
        price: numeric,
        rate: numeric
      })
    )
    .min(1)
    .max(maxItems)
});
export function readInvoice(raw: string) {
  if (raw.length > 100000) throw Error('Draft exceeds 100 KB.');
  try {
    return draft.parse(JSON.parse(raw));
  } catch {
    throw Error('Choose an InvoiceCraft draft in JSON format.');
  }
}
