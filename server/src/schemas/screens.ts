import { z } from 'zod';

const copy = z.object({
  title: z.string().trim().max(90),
  description: z.string().trim().max(320)
});
export const messages = z.object({ missing: copy, error: copy, maintenance: copy });
