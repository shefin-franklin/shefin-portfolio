import { listRecords } from '../services/list.ts';
import { z } from 'zod';
import type { Document } from 'mongodb';
import type { Request, RequestHandler } from 'express';
import { randomInt } from 'node:crypto';
import { records as collections } from '../models/records.ts';
import { schemas } from '../schemas/input.ts';

const key = (req: Request) => ({
  owner: req.dataOwner,
  id: z.coerce.number().int().positive().parse(req.params.id)
});
const expose = ({ _id, owner: _owner, ...row }: Document) => row;
const ok = () => ({ success: true, time: new Date().toISOString(), message: 'OK' });

export function recordController(name: keyof typeof schemas) {
  const schema = schemas[name],
    records = collections[name],
    singular = name.slice(0, -1);
  const missing = { success: false, error: 'Record not found.' };
  const list: RequestHandler = async (req, res) => {
    const { rows, total, offset, limit } = await listRecords(name, req.dataOwner, req.query);
    res.json({
      ...ok(),
      [name]: rows.map(expose),
      ['total_' + name]: total,
      offset,
      limit
    });
  };
  const read: RequestHandler = async (req, res) => {
    const row = await records.findOne(key(req));
    if (!row) return res.status(404).json(missing);
    res.json({ ...ok(), [singular]: expose(row) });
  };
  const create: RequestHandler = async (req, res) => {
    const now = new Date().toISOString();
    const row: Document = {
      ...schema.parse(req.body),
      id: randomInt(1, 2 ** 47),
      owner: req.dataOwner,
      created_at: now,
      updated_at: now
    };
    if (name === 'products') row.photo_url ??= '/product.svg';
    await records.insertOne(row);
    res.status(201).json({ ...ok(), [singular]: expose(row) });
  };
  const update: RequestHandler = async (req, res) => {
    const result = await records.updateOne(key(req), {
      $set: { ...schema.parse(req.body), updated_at: new Date().toISOString() }
    });
    if (!result.matchedCount) return res.status(404).json(missing);
    res.json({ success: true });
  };
  const remove: RequestHandler = async (req, res) => {
    const result = await records.deleteOne(key(req));
    if (!result.deletedCount) return res.status(404).json(missing);
    res.json({ success: true });
  };
  return { list, read, create, update, remove };
}
