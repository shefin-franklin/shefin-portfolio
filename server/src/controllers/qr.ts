import { member } from '../services/tool-session.ts';
import type { RequestHandler } from 'express';
import { codeFilters } from '../shared/tool-library.ts';
import { libraryFields, renameFields } from '../schemas/tool-library.ts';
import { previousLabel } from '../services/tool-library.ts';
import { z } from 'zod';
import { countChanged, signal } from '../services/live.ts';
import { codes } from '../models/qr-codes.ts';
import { active, saveCode, library, removeCode, updateCode } from '../services/qr-codes.ts';
import { digest, token } from '../utils/crypto.ts';
import { identifier, label, scanLimit } from '../schemas/qr-api.ts';

const secret = z.string().regex(/^[a-f0-9]{64}$/);
const lookup = z.strictObject({ id: identifier });
const create = z.strictObject({
  member: secret,
  label: label.default(''),
  proof: secret,
  ciphertext: z
    .string()
    .min(40)
    .max(16384)
    .regex(/^[A-Za-z0-9_-]+$/),
  locked: z.boolean(),
  limit: scanLimit.nullable(),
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
  await saveCode(id, req.account.owner, { ...input, expires });
  res.status(201).json({ id });
};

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
    { returnDocument: 'before', projection: { ciphertext: 1, expires: 1, creator: 1 } }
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
  countChanged('qr', code.creator);
  res.json({ ciphertext: code.ciphertext, expires: code.expires });
};

// Project only management metadata. The scan URL, proof and ciphertext are
// not recoverable through the library, even by the owner.
const listing = z.strictObject({ ...libraryFields, filter: z.enum(codeFilters).default('all') });
export const listCodes: RequestHandler = async (req, res) => {
  const input = listing.parse(req.body);
  if (input.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload the editor.' });
  res.json(await library(req.account.owner, input.page, input));
};

const rename = lookup.extend(renameFields);
export const renameCode: RequestHandler = async (req, res) => {
  const input = rename.parse(req.body);
  if (input.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Reload the editor.' });
  const result = await codes.updateOne(
    { ...active(), creator: req.account.owner, _id: input.id, ...previousLabel(input.previous) },
    { $set: { label: input.label } }
  );
  if (!result.matchedCount)
    return res.status(409).json({ error: 'Code changed or unavailable. Refresh your library.' });
  if (result.modifiedCount) void signal('qr', req.account.owner);
  res.status(204).end();
};

const change = lookup.extend({ paused: z.boolean() });
export const pauseCode: RequestHandler = async (req, res) => {
  const { id, paused } = change.parse(req.body);
  if (!(await updateCode(req.account.owner, id, { paused })))
    return res.status(404).json({ error: 'Code unavailable.' });
  res.status(204).end();
};

const revoke = lookup.extend({ owner: secret.optional() });
export const revokeCode: RequestHandler = async (req, res) => {
  const { id, owner } = revoke.parse(req.body);
  if (!(await removeCode(req.account.owner, id, owner)))
    return res.status(404).json({ error: 'Code unavailable.' });
  res.status(204).end();
};
