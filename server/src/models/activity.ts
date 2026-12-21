import { db } from '../lib/mongo.ts';

export const activity = db.collection<{
  at: Date;
  actor: string;
  event: string;
  target?: string;
  status: number;
  expires: Date;
  app: string;
  request?: string;
}>('activity');
