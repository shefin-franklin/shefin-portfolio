import { db } from '../lib/mongo.ts';
import type { BioPage, BioReport } from '../shared/bio.ts';

// A profile can reserve a name without creating or publishing a page.
export type BioRecord = {
  _id: string;
  handle?: string;
  handles?: string[];
  draft?: BioPage;
  live?: BioPage;
  version: number;
  revision?: number;
  blocked?: boolean;
  reports?: number;
  reason?: BioReport['reason'];
  reportedAt?: Date;
  views?: number;
  clicks?: Record<string, number>;
};
export const bios = db.collection<BioRecord>('bio_pages');
