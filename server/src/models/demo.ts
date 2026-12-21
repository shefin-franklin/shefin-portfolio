import { db } from '../lib/mongo.ts';

export const codes = db.collection<{ _id: string; issuer: string; expires: Date }>('demo_codes');
