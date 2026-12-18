import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { db } from '../config/database.ts';

export const apps = db.collection<{ _id: string; owner: string; name: string; key: string }>(
  'applications'
);
const input = z.object({ name: z.string().trim().min(1).max(60) });
export const resolveApplication: RequestHandler = async (req, res, next) => {
  const result = z.uuid().safeParse(req.params.appId);
  if (!result.success) return res.status(404).json({ error: 'Application not found.' });
  const app = await apps.findOne({ _id: result.data });
  if (!app) return res.status(404).json({ error: 'Application not found.' });
  res.locals.appOwner = app.owner;
  req.application = { id: result.data, name: app.name };
  next();
};
export const listApplications: RequestHandler = async (req, res) => {
  const items = await apps.find({ owner: req.account.owner }).sort({ key: 1 }).toArray();
  res.json([
    { id: 'portfolio', name: 'Portfolio' },
    ...items.map(({ _id: id, name }) => ({ id, name }))
  ]);
};
export const saveApplication: RequestHandler = async (req, res) => {
  const { name } = input.parse(req.body);
  const key = name.toLowerCase();
  const owner = req.account.owner;
  const id = req.params.id === undefined ? undefined : z.uuid().parse(req.params.id);
  const conflict = () =>
    res.status(409).json({ error: 'An application with this name already exists.' });
  if (key === 'portfolio') return conflict();
  try {
    if (id) {
      const result = await apps.updateOne({ _id: id, owner }, { $set: { name, key } });
      if (!result.matchedCount) return res.status(404).json({ error: 'Application not found.' });
      return res.json({ id, name });
    }
    const created = randomUUID();
    await apps.insertOne({ _id: created, owner, name, key });
    return res.status(201).json({ id: created, name });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return conflict();
    throw error;
  }
};

// Preserve the original portfolio keys. New scopes include both the authenticated
// owner and a server-generated application ID, never an owner supplied by the client.
export const selectApplication: RequestHandler = async (req, res, next) => {
  const id = req.get('X-Application-Id') ?? 'portfolio';
  const owner = req.account.owner;
  if (id === 'portfolio') {
    req.dataOwner = owner;
  } else {
    const app = z.uuid().safeParse(id).success ? await apps.findOne({ _id: id, owner }) : null;
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    res.locals.appOwner = app.owner;
    req.application = { id, name: app.name };
    req.dataOwner = owner + ':app:' + id;
  }
  next();
};
