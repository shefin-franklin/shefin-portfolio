import { MongoClient, type Document } from 'mongodb';
export interface Account {
  appId?: string;
  suspended?: boolean;
  _id: string;
  name: string;
  owner: string;
  emailVerifiedAt?: Date;
  version: string;
  salt: string;
  hash: string;
  reset?: string;
  until?: Date;
}
declare global {
  namespace Express {
    interface Request {
      account: Account;
      dataOwner: string;
      application?: { id: string; name: string };
    }
  }
}
const uri = process.env.MONGODB_URI;
if (!uri && process.env.NODE_ENV === 'production') throw Error('MONGODB_URI required');
export const client = new MongoClient(uri || 'mongodb://127.0.0.1:27017/dashboard', {
  serverSelectionTimeoutMS: 10000
});
export const db = client.db();
export const accounts = db.collection<Account>('accounts');
export const verifications = db.collection<{
  _id: string;
  nonce: string;
  signature: string;
  remaining: number;
  resendAt: Date;
  expires: Date;
}>('signup_codes');
export const sessions = db.collection<{
  appId?: string;
  _id: string;
  email: string;
  version: string;
  expires: Date;
}>('sessions');
export const state = db.collection<{ _id: string; value: Document }>('state');
export const ping = () => db.command({ ping: 1 });
export async function connect() {
  await client.connect();
  await Promise.all([
    db.collection('applications').createIndex({ owner: 1, key: 1 }, { unique: true }),
    accounts.createIndex({ appId: 1, owner: 1 }),
    verifications.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    accounts.createIndex({ reset: 1 }, { sparse: true }),
    ...['products', 'users'].flatMap((name) => [
      db.collection(name).createIndex({ owner: 1, id: 1 }, { unique: true }),
      db
        .collection(name)
        .createIndex({ owner: 1, [name === 'users' ? 'role' : 'category']: 1, id: -1 })
    ])
  ]);
}
