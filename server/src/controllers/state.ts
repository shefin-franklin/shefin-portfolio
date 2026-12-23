import { saveArtwork } from '../services/artwork.ts';
import { signal } from '../services/live.ts';
import { z } from 'zod';
import type { Request, RequestHandler } from 'express';
import { state } from '../models/records.ts';
import { schemas as states } from '../schemas/state.ts';
const stateKeys = z.enum(['chat', 'kanban', 'notifications', 'profile', 'account', 'preferences']);
function stateId(req: Request) {
  return req.dataOwner + ':' + stateKeys.parse(req.params.key);
}
// Load only the signed-in user's three shared dashboard stores.
export const readDashboardState: RequestHandler = async (req, res) => {
  const keys = ['kanban', 'chat', 'notifications'];
  const ids = keys.map((key) => req.dataOwner + ':' + key);
  const docs = await state.find({ _id: { $in: ids } }).toArray();
  const values = new Map(docs.map(({ _id, value }) => [_id, value]));
  res.json(Object.fromEntries(keys.map((key, i) => [key, values.get(ids[i]) ?? null])));
};
export const read: RequestHandler = async (req, res) => {
  const doc = await state.findOne({ _id: stateId(req) });
  res.json(doc?.value ?? null);
};
export const write: RequestHandler = async (req, res) => {
  const key = stateKeys.parse(req.params.key);
  const value = states[key].parse(req.body);
  if ('username' in value) {
    const id = stateId(req);
    const previous = await state.findOne({ _id: id });
    await saveArtwork(req.account.owner, value, [previous?.value], id);
  }
  if ('email' in value) value.email = req.account.email;
  await state.updateOne({ _id: stateId(req) }, { $set: { value } }, { upsert: true });
  void signal(key, req.dataOwner);
  res.json(value);
};
