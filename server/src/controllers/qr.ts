import type { RequestHandler, Request } from 'express';
import { z } from 'zod';
import { db } from '../config/database.ts';
import { digest, token } from '../utils/crypto.ts';

// New codes belong to the creating portfolio account. Older anonymous codes
// remain scannable, but cannot be claimed by an account using the scan link.
type Code = {
  _id: string;
  proofHash: string;
  creator?: string;
  label?: string;
  created?: Date;
  opens?: number;
  paused?: boolean;
  ownerHash?: string;
  ciphertext: string;
  locked: boolean;
  remaining: number | null;
  expires: Date | null;
};
const codes = db.collection<Code>('qr_codes');
const secret = z.string().regex(/^[a-f0-9]{64}$/);
const lookup = z.strictObject({ id: z.string().regex(/^[a-f0-9]{32}$/) });
// The client echoes a non-secret account identifier to catch tab switches.
// Authorization always comes from requireAccount, never the submitted identifier.
function member(req: Request) {
  return digest('qr:' + req.account.owner);
}
export const qrSession: RequestHandler = (req, res) => {
  res.json({ id: member(req), name: req.account.name });
};
const create = z.strictObject({
  member: secret,
  label: z
    .string()
    .trim()
    .max(60)
    .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u)
    .default(''),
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
  if (input.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload the editor.' });
  const expires = input.expires ? new Date(input.expires) : null;
  if (expires && expires.getTime() <= Date.now())
    return res.status(400).json({ error: 'Choose a future expiry time.' });
  // Only the server assigns IDs. An expired URL can never be re-registered.
  const id = token().slice(0, 32);
  await codes.insertOne({
    _id: id,
    proofHash: digest(input.proof),
    creator: req.account.owner,
    created: new Date(),
    opens: 0,
    label: input.label,
    paused: false,
    ciphertext: input.ciphertext,
    locked: input.locked,
    remaining: input.limit,
    expires
  });
  res.status(201).json({ id });
};

// TTL cleanup runs asynchronously. Check validity on every request using
// database time, including when multiple API instances handle the final scan.
function active() {
  return {
    $or: [{ remaining: null }, { remaining: { $gt: 0 } }],
    $expr: { $or: [{ $eq: ['$expires', null] }, { $gt: ['$expires', '$$NOW'] }] }
  };
}

export const statusCode: RequestHandler = async (req, res) => {
  const { id } = lookup.parse(req.body);
  const code = await codes.findOne(
    { ...active(), _id: id },
    {
      projection: { _id: 0, locked: 1, remaining: 1, expires: 1, paused: 1 }
    }
  );
  if (!code) return res.status(410).json(expired);
  if (code.paused) return res.status(423).json({ error: 'QR code paused' });
  res.json({ locked: code.locked, remaining: code.remaining, expires: code.expires });
};

const open = lookup.extend({ proof: secret });
export const openCode: RequestHandler = async (req, res) => {
  const { id, proof } = open.parse(req.body);
  // One conditional write verifies the credential and claims a scan. Returning
  // the pre-update document lets us erase the payload on the very last open.
  const code = await codes.findOneAndUpdate(
    { ...active(), _id: id, paused: { $ne: true }, proofHash: digest(proof) },
    [
      {
        $set: {
          opens: { $add: [{ $ifNull: ['$opens', 0] }, 1] },
          remaining: { $subtract: ['$remaining', 1] },
          ciphertext: { $cond: [{ $eq: ['$remaining', 1] }, '$$REMOVE', '$ciphertext'] },
          expires: { $cond: [{ $eq: ['$remaining', 1] }, '$$NOW', '$expires'] }
        }
      }
    ],
    { returnDocument: 'before', projection: { ciphertext: 1, expires: 1 } }
  );
  if (!code) {
    const current = await codes.findOne(
      { ...active(), _id: id },
      { projection: { paused: 1, locked: 1 } }
    );
    if (!current) return res.status(410).json(expired);
    if (current.paused) return res.status(423).json({ error: 'QR code paused' });
    if (!current.locked)
      return res.status(403).json({ error: 'Invalid QR link. Check the original code.' });
    return res.status(403).json({ error: 'Incorrect password. Please try again.' });
  }
  res.json({ ciphertext: code.ciphertext, expires: code.expires });
};

// Project only management metadata. The scan URL, proof and ciphertext are
// not recoverable through the library, even by the owner.
const listing = z.strictObject({ member: secret, page: z.number().int().min(0).max(100000) });
export const listCodes: RequestHandler = async (req, res) => {
  const input = listing.parse(req.body);
  if (input.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload the editor.' });
  const rows = await codes
    .find(
      { ...active(), creator: req.account.owner },
      {
        projection: {
          label: 1,
          created: 1,
          remaining: 1,
          expires: 1,
          locked: 1,
          paused: 1,
          opens: 1
        }
      }
    )
    .sort({ created: -1, _id: -1 })
    .skip(input.page * 10)
    .limit(11)
    .toArray();
  res.json({
    items: rows.slice(0, 10).map(({ _id, ...row }) => ({ ...row, id: _id })),
    more: rows.length > 10
  });
};

const change = lookup.extend({ paused: z.boolean() });
export const pauseCode: RequestHandler = async (req, res) => {
  const { id, paused } = change.parse(req.body);
  const result = await codes.updateOne(
    { ...active(), _id: id, creator: req.account.owner },
    { $set: { paused } }
  );
  if (!result.matchedCount) return res.status(404).json({ error: 'Code unavailable.' });
  res.status(204).end();
};

const revoke = lookup.extend({ owner: secret.optional() });
export const revokeCode: RequestHandler = async (req, res) => {
  const { id, owner } = revoke.parse(req.body);
  // Accept a legacy management key only for a record predating account ownership.
  const scope = owner
    ? { creator: { $exists: false }, ownerHash: digest(owner) }
    : { creator: req.account.owner };
  const result = await codes.deleteOne({ _id: id, ...scope });
  if (!result.deletedCount) return res.status(404).json({ error: 'Code unavailable.' });
  res.status(204).end();
};
