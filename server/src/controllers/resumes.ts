import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { digest } from '../utils/crypto.ts';
import { db } from '../lib/mongo.ts';
import { accounts } from '../models/account.ts';
import { member } from '../services/tool-session.ts';
import { reviewArtwork, saveArtwork } from '../services/artwork.ts';
import { resumeSchema, resumeIssue, type Publication } from '../shared/resume.ts';

const snapshots = db.collection<Publication & { _id: string; photoDigest?: string }>('resumes');
const identity = { member: z.string(), revision: z.uuid().nullable() };
const publish = z.strictObject({ ...identity, resume: resumeSchema });
const conflict = { error: 'The account or published resume changed. Refresh before continuing.' };
export const viewResume: RequestHandler = async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const record = await snapshots.findOne({ id });
  if (
    !record ||
    !(await accounts.findOne(
      { owner: record['_id'], appId: { $exists: false }, suspended: { $ne: true } },
      { projection: { _id: 1 } }
    ))
  )
    return res.status(404).json({ error: 'Resume unavailable.' });
  res.json(record.resume);
};

export const mine: RequestHandler = async (req, res) => {
  if (req.query.member !== member(req)) return res.status(409).json(conflict);
  res.json(
    await snapshots.findOne({ _id: req.account.owner }, { projection: { _id: 0, photoDigest: 0 } })
  );
};
export const publishResume: RequestHandler = async (req, res) => {
  const input = publish.parse(req.body);
  const owner = req.account.owner;
  if (input.member !== member(req)) return res.status(409).json(conflict);
  const issue = resumeIssue(input.resume);
  if (issue) return res.status(400).json({ error: issue });
  const current = await snapshots.findOne({ _id: owner });
  if ((current?.revision ?? null) !== input.revision) return res.status(409).json(conflict);
  // A browser draft retains its inline portrait. Reuse the owner's existing
  // signed image when only text or template preferences have changed.
  const photo = input.resume.photo;
  const photoDigest = photo.startsWith('data:')
    ? digest(photo)
    : photo && photo === current?.resume.photo
      ? current.photoDigest
      : undefined;
  if (
    photoDigest &&
    current?.photoDigest === photoDigest &&
    current.resume.photo.startsWith('https:')
  )
    input.resume.photo = current.resume.photo;
  await saveArtwork(owner, input.resume, [current?.resume, req.account.personal]);
  const snapshot = {
    id: current?.id ?? randomUUID(),
    revision: randomUUID(),
    updated: new Date().toISOString(),
    resume: input.resume
  };
  const stored = photoDigest ? { ...snapshot, photoDigest } : snapshot;
  if (current) {
    const result = await snapshots.replaceOne({ _id: owner, revision: current.revision }, stored);
    if (!result.matchedCount) return res.status(409).json(conflict);
  } else {
    try {
      await snapshots.insertOne({ _id: owner, ...stored });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000)
        return res.status(409).json(conflict);
      throw error;
    }
  }
  res.json(snapshot);
};
export const revoke: RequestHandler = async (req, res) => {
  const input = z.strictObject({ ...identity, revision: z.uuid() }).parse(req.body);
  if (input.member !== member(req)) return res.status(409).json(conflict);
  const owner = req.account.owner;
  await reviewArtwork(owner);
  const result = await snapshots.deleteOne({ _id: owner, revision: input.revision });
  if (!result.deletedCount) return res.status(409).json(conflict);
  res.status(204).end();
};
