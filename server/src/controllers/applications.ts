import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { z } from 'zod';
import { apps } from '../models/applications.ts';

const input = z.object({ name: z.string().trim().min(1).max(60) });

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
