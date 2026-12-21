import { db } from '../lib/mongo.ts';
import type { z } from 'zod';
import type { messages } from '../schemas/screens.ts';

export const inbox = db.collection<{
  replies?: {
    id: string;
    at: Date;
    by: string;
    subject: string;
    message: string;
    sandbox: boolean;
  }[];
  sending?: { id: string; until: Date };
  name: string;
  email: string;
  message: string;
  status: string;
  at: Date;
  expires: Date;
}>('inbox');
export const visits = db.collection<{
  _id: string;
  day: string;
  path: string;
  views: number;
  visitors: number;
  expires: Date;
}>('visits');
export const screens = db.collection<{ _id: string; messages: z.infer<typeof messages> }>(
  'screens'
);
export const sections = ['blog', 'projects'] as const;
// MongoDB's TTL monitor runs asynchronously. Enforce retention when reading or updating.
export const retained = () => ({ expires: { $gt: new Date() } });

// Store only read IDs per user. Reading a notification never modifies a shared enquiry.
export const receipts = db.collection<{ _id: string; ids: string[] }>('notice_receipts');
