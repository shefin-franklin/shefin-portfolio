import { defaultOptions, type LibraryOptions } from '../shared/tool-library.ts';
import { expiresSoon, inTime, librarySort, literalSearch } from './tool-library.ts';
import { codes } from '../models/qr-codes.ts';
import { digest } from '../utils/crypto.ts';
import { signal } from './live.ts';

// TTL cleanup runs asynchronously. Check validity on every request using
// database time, including when multiple API instances handle the final scan.
export function active() {
  return {
    $or: [{ remaining: null }, { remaining: { $gt: 0 } }],
    $expr: inTime
  };
}

type NewCode = {
  proof: string;
  ciphertext: string;
  locked: boolean;
  label: string;
  limit: number | null;
  expires: Date | null;
};

// Store only the proof hash and encrypted payload. Both the studio and API use
// the same account scope, scan counter and real-time library events.
export async function saveCode(id: string, creator: string, input: NewCode) {
  const info = {
    id,
    created: new Date(),
    opens: 0,
    label: input.label,
    paused: false,
    locked: input.locked,
    remaining: input.limit,
    expires: input.expires
  };
  const { id: _id, ...metadata } = info;
  await codes.insertOne({
    _id,
    creator,
    ...metadata,
    proofHash: digest(input.proof),
    ciphertext: input.ciphertext
  });
  void signal('qr', creator);
  return info;
}

const projection = {
  label: 1,
  created: 1,
  remaining: 1,
  expires: 1,
  locked: 1,
  paused: 1,
  opens: 1
};
export async function library(
  creator: string,
  page: number,
  options: LibraryOptions = defaultOptions
) {
  const { search, filter, order } = options;
  const text = literalSearch(search);
  const rows = await codes
    .find(
      {
        creator,
        $and: [
          active(),
          ...(search ? [{ $or: [{ label: text }, { _id: text }] }] : []),
          ...(filter === 'expiring' ? [{ $expr: expiresSoon }] : [])
        ],
        ...(filter === 'paused' && { paused: true }),
        ...(filter === 'active' && { paused: { $ne: true } }),
        ...(filter === 'locked' && { locked: true })
      },
      { projection, maxTimeMS: 3500, sort: librarySort(order, 'opens') }
    )
    .skip(page * 10)
    .limit(11)
    .toArray();
  return {
    items: rows.slice(0, 10).map(({ _id, ...row }) => ({ ...row, id: _id })),
    more: rows.length > 10
  };
}

export async function findCode(creator: string, id: string) {
  const row = await codes.findOne({ ...active(), creator, _id: id }, { projection });
  if (!row) return null;
  const { _id, ...metadata } = row;
  return { id: _id, ...metadata };
}

export async function updateCode(
  creator: string,
  id: string,
  changes: { paused?: boolean; label?: string }
) {
  const result = await codes.updateOne({ ...active(), creator, _id: id }, { $set: changes });
  if (result.modifiedCount) void signal('qr', creator);
  return !!result.matchedCount;
}

export async function removeCode(creator: string, id: string, legacyOwner?: string) {
  // A legacy management key works only on an anonymous record.
  const scope = legacyOwner
    ? { creator: { $exists: false }, ownerHash: digest(legacyOwner) }
    : { creator };
  const result = await codes.deleteOne({ _id: id, ...scope });
  if (result.deletedCount) void signal('qr', creator);
  return !!result.deletedCount;
}
