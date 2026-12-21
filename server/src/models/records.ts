import { db } from '../lib/mongo.ts';
import type { Document } from 'mongodb';

export const records = { products: db.collection('products'), users: db.collection('users') };
export const state = db.collection<{ _id: string; value: Document }>('state');
