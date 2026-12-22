import type { Sort } from 'mongodb';
import type { LibraryOptions } from '../shared/tool-library.ts';

// Match literal text, including punctuation in URLs. No user-supplied patterns.
export function literalSearch(text: string) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

// The ID breaks ties when records have the same date or usage count.
export function librarySort(order: LibraryOptions['order'], usage: 'clicks' | 'opens'): Sort {
  if (order === 'oldest') return { created: 1, _id: 1 };
  return { ...(order === 'popular' && { [usage]: -1 }), created: -1, _id: -1 };
}

export const inTime = { $or: [{ $eq: ['$expires', null] }, { $gt: ['$expires', '$$NOW'] }] };
export const hasClicks = { $or: [{ $eq: ['$limit', null] }, { $lt: ['$clicks', '$limit'] }] };

// Callers also apply the normal availability checks, including time and usage limits.
export const expiresSoon = {
  $and: [{ $ne: ['$expires', null] }, { $lte: ['$expires', { $add: ['$$NOW', 7 * 86400000] }] }]
};

// Treat absent labels on older records as blank. An edit in a second tab must
// not silently replace a more recent label.
export const previousLabel = (previous: string) =>
  previous
    ? { label: previous }
    : { $and: [{ $or: [{ label: '' }, { label: { $exists: false } }] }] };
