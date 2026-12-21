import { MongoClient, type Document } from 'mongodb';
export type QrKey = {
  id: string;
  name: string;
  scope: 'images' | 'manage';
  hash: string;
  version: string;
  created: Date;
  expires: Date;
};

export interface Account {
  qrKeys?: QrKey[];
  providers?: Partial<Record<'google' | 'github', string>>;
  socialOnly?: boolean;
  newsletter?: boolean;
  personal?: { bio: string; website: string; photo: string };
  profileVersion?: number;
  factor?: { secret: string; last: number; recovery: string[] };
  firstName?: string;
  lastName?: string;
  phone?: string;
  // Older documents may still carry retired role strings. Only assignedRole interprets them.
  access?: string;
  grantedBy?: string;

  email: string;
  createdAt?: Date;
  lastLogin?: Date;
  setup?: { hash: string; until: Date; email: string };
  invited?: boolean;
  appId?: string;
  suspended?: boolean;
  _id: string;
  name: string;
  owner: string;
  emailVerifiedAt?: Date;
  approval?: { by: string; at: Date };
  version: string;
  salt: string;
  hash: string;
  resetRequest?: string;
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
  owner?: string; // Older sessions predate live device updates.
  device?: string; // Legacy user agent
  deviceLabel?: string;
  started?: Date;
  appId?: string;
  _id: string;
  email: string;
  version: string;
  expires: Date;
}>('sessions');
export const accessSettings = db.collection<{ _id: string; inviteOnly: boolean }>(
  'access_settings'
);
export const state = db.collection<{ _id: string; value: Document }>('state');
// Concurrent health probes share one bounded round trip. An outage must
// never leave a rejected promise cached after the database recovers.
let probe: Promise<Document> | undefined;
export function ping() {
  return (probe ??= db.command({ ping: 1 }, { timeoutMS: 2500 }).finally(() => {
    probe = undefined;
  }));
}
export async function connect() {
  await client.connect();
  // Preserve legacy document IDs and session joins when an email changes.
  await accounts.updateMany({ email: { $exists: false } }, [
    { $set: { email: { $arrayElemAt: [{ $split: ['$_id', ':'] }, -1] } } }
  ]);
  await Promise.all([
    ...['portfolio_backups', 'activity', 'visits', 'inbox', 'live_versions', 'qr_codes'].map(
      (name) => db.collection(name).createIndex({ expires: 1 }, { expireAfterSeconds: 0 })
    ),
    db.collection('short_links').createIndex({ creator: 1, created: -1, _id: -1 }),
    db
      .collection('short_links')
      .createIndex({ expires: 1 }, { partialFilterExpression: { guestHash: { $exists: true } } }),
    db.collection('qr_codes').createIndex({ creator: 1, created: -1, _id: -1 }),
    db.collection('activity').createIndex({ at: -1 }),
    db.collection('activity').createIndex({ app: 1, at: -1 }),
    db.collection('inbox').createIndex({ at: -1, _id: -1 }),
    db.collection('visits').createIndex({ day: 1 }),
    db.collection('rate_limits').createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),

    db.collection('applications').createIndex({ owner: 1, key: 1 }, { unique: true }),
    db.collection('oauth_flows').createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    ...['google', 'github'].map((provider) => {
      const key = 'providers.' + provider;
      return accounts.createIndex(
        { appId: 1, [key]: 1 },
        { unique: true, partialFilterExpression: { [key]: { $type: 'string' } } }
      );
    }),
    accounts.createIndex({ appId: 1, owner: 1 }),
    accounts.createIndex({ appId: 1, email: 1 }, { unique: true }),
    accounts.createIndex({ 'setup.hash': 1 }, { sparse: true }),
    db.collection('demo_codes').createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    db.collection('account_removals').createIndex({ retryAt: 1 }),
    sessions.createIndex({ email: 1 }),
    sessions.createIndex({ version: 1, expires: 1 }),
    verifications.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    accounts.createIndex({ 'qrKeys.hash': 1 }, { sparse: true, unique: true }),
    accounts.createIndex({ reset: 1 }, { sparse: true }),
    ...['products', 'users'].flatMap((name) => [
      db.collection(name).createIndex({ owner: 1, id: 1 }, { unique: true }),
      db
        .collection(name)
        .createIndex({ owner: 1, [name === 'users' ? 'role' : 'category']: 1, id: -1 })
    ])
  ]);
}
