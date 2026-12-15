import { z } from 'zod';
import type { Document, Filter } from 'mongodb';
import { schemas } from '../schemas/input.ts';
import { db } from '../config/database.ts';
export async function listRecords(name: keyof typeof schemas, owner: string, query: unknown) {
  const records = db.collection(name),
    schema = schemas[name];
  const { page, limit, search, categories, roles, sort } = z
    .object({
      page: z.coerce.number().int().min(1).max(1000000).default(1),
      limit: z.coerce.number().int().min(1).max(500).default(10),
      search: z.string().max(200).optional(),
      categories: z.string().max(500).optional(),
      roles: z.string().max(500).optional(),
      sort: z.string().max(1000).optional()
    })
    .parse(query);
  const filter: Filter<Document> = { owner };
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = Object.keys(schema.shape)
      .filter((k) => k !== 'price' && k !== 'photo_url')
      .map((k) => ({ [k]: regex }));
  }
  if (categories) filter.category = { $in: categories.split(/[.,]/) };
  if (roles) filter.role = { $in: roles.split(/[.,]/) };
  const order: Record<string, 1 | -1> = {};
  if (sort) {
    let parsed;
    try {
      parsed = JSON.parse(sort);
    } catch {
      throw new z.ZodError([{ code: 'custom', message: 'Invalid sort', path: ['sort'] }]);
    }
    for (const item of z.array(z.object({ id: z.string(), desc: z.boolean() })).parse(parsed)) {
      if (
        Object.hasOwn(schema.shape, item.id) ||
        ['id', 'created_at', 'updated_at'].includes(item.id)
      )
        order[item.id] = item.desc ? -1 : 1;
    }
  }
  order.id ??= -1;
  const offset = (page - 1) * limit;
  const [rows, total] = await Promise.all([
    records.find(filter, { sort: order }).skip(offset).limit(limit).toArray(),
    records.countDocuments(filter)
  ]);
  return { rows, total, offset, limit };
}
