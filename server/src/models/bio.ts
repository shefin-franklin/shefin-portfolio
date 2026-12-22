import { db } from '../lib/mongo.ts';
import type { BioPage, BioReport } from '../shared/bio.ts';

// The unique handle is assigned on first publication. A draft never reserves a URL.
export type BioRecord = {
  _id: string;
  handle?: string;
  draft: BioPage;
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
