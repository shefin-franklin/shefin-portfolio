import { db } from '../lib/mongo.ts';

export const apps = db.collection<{ _id: string; owner: string; name: string; key: string }>(
  'applications'
);
