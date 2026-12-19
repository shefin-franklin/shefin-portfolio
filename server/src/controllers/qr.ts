import type { RequestHandler } from 'express';
import { z } from 'zod';
import { db } from '../config/database.ts';
import { digest, token } from '../utils/crypto.ts';

// Content is encrypted in the browser. The scan secret and the separate
// revocation key are never stored in this collection.
type Code = {
  _id: string;
  proofHash: string;
  ownerHash: string;
  ciphertext: string;
  locked: boolean;
  remaining: number | null;
  expires: Date | null;
};
const codes = db.collection<Code>('qr_codes');
const secret = z.string().regex(/^[a-f0-9]{64}$/);
const lookup = z.strictObject({ id: z.string().regex(/^[a-f0-9]{32}$/) });
const create = z.strictObject({
  proof: secret,
  ciphertext: z
    .string()
    .min(40)
    .max(16384)
    .regex(/^[A-Za-z0-9_-]+$/),
  locked: z.boolean(),
  limit: z.number().int().min(1).max(1000000).nullable(),
  expires: z.iso.datetime().nullable()
});
const expired = { error: 'QR code expired', code: 'QR_EXPIRED' };
export const createCode: RequestHandler = async (req, res) => {
  const input = create.parse(req.body);
  const expires = input.expires ? new Date(input.expires) : null;
  if (expires && expires.getTime() <= Date.now())
    return res.status(400).json({ error: 'Choose a future expiry time.' });
  // Only the server assigns IDs. An expired URL can never be re-registered.
  const id = token().slice(0, 32);
  const owner = token();
  await codes.insertOne({
    _id: id,
    proofHash: digest(input.proof),
    ownerHash: digest(owner),
    ciphertext: input.ciphertext,
    locked: input.locked,
    remaining: input.limit,
    expires
  });
  res.status(201).json({ id, owner });
};

// TTL cleanup runs asynchronously. Check validity on every request using
// database time, including when multiple API instances handle the final scan.
function active(id: string) {
  return {
    _id: id,
    $or: [{ remaining: null }, { remaining: { $gt: 0 } }],
    $expr: { $or: [{ $eq: ['$expires', null] }, { $gt: ['$expires', '$$NOW'] }] }
  };
}

export const statusCode: RequestHandler = async (req, res) => {
  const { id } = lookup.parse(req.body);
  const code = await codes.findOne(active(id), {
    projection: { _id: 0, locked: 1, remaining: 1, expires: 1 }
  });
  if (!code) return res.status(410).json(expired);
  res.json(code);
};

const open = lookup.extend({ proof: secret });
export const openCode: RequestHandler = async (req, res) => {
  const { id, proof } = open.parse(req.body);
  // One conditional write verifies the credential and claims a scan. Returning
  // the pre-update document lets us erase the payload on the very last open.
  const code = await codes.findOneAndUpdate(
    { ...active(id), proofHash: digest(proof) },
    [
      {
        $set: {
          remaining: { $subtract: ['$remaining', 1] },
          ciphertext: { $cond: [{ $eq: ['$remaining', 1] }, '$$REMOVE', '$ciphertext'] },
          expires: { $cond: [{ $eq: ['$remaining', 1] }, '$$NOW', '$expires'] }
        }
      }
    ],
    { returnDocument: 'before', projection: { ciphertext: 1, expires: 1 } }
  );
  if (!code) {
    if (!(await codes.findOne(active(id), { projection: { _id: 1 } })))
      return res.status(410).json(expired);
    return res.status(403).json({ error: 'Incorrect password. Please try again.' });
  }
  res.json({ ciphertext: code.ciphertext, expires: code.expires });
};

const revoke = lookup.extend({ owner: secret });
export const revokeCode: RequestHandler = async (req, res) => {
  const { id, owner } = revoke.parse(req.body);
  const result = await codes.deleteOne({ _id: id, ownerHash: digest(owner) });
  if (!result.deletedCount)
    return res.status(404).json({ error: 'Code unavailable or incorrect management key.' });
  res.status(204).end();
};
