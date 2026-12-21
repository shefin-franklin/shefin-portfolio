import { db } from '../lib/mongo.ts';
import type { ShortLink } from '../shared/short-links.ts';

export type RecordData = Omit<ShortLink, 'slug' | 'created' | 'expires'> & {
  _id: string;
  created: Date;
  expires: Date | null;
  creator?: string;
  guestHash?: string;
};
export const links = db.collection<RecordData>('short_links');

// Deleted slugs stay reserved so old printed links can never point at a new
// owner's content. Discard the target, account and counters on removal.
export const tombstone = [{ $replaceWith: { _id: '$_id', removed: true } }];
export const removeAccountLinks = (creator: string) => links.updateMany({ creator }, tombstone);
export const clearGuestLinks = () =>
  links.updateMany({ guestHash: { $exists: true }, expires: { $lte: new Date() } }, tombstone);
