import type { RequestHandler } from 'express';
import { screens } from '../models/site-tools.ts';
import { messages } from '../schemas/screens.ts';

export const readScreens: RequestHandler = async (_req, res) =>
  res.json((await screens.findOne({ _id: 'site' }))?.messages ?? {});
export const writeScreens: RequestHandler = async (req, res) => {
  await screens.updateOne(
    { _id: 'site' },
    { $set: { messages: messages.parse(req.body) } },
    { upsert: true }
  );
  res.json({ ok: true });
};
