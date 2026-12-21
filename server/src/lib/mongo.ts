import { MongoClient, type Document } from 'mongodb';

const uri = process.env.MONGODB_URI;
if (!uri && process.env.NODE_ENV === 'production') throw Error('MONGODB_URI required');
export const client = new MongoClient(uri || 'mongodb://127.0.0.1:27017/dashboard', {
  serverSelectionTimeoutMS: 10000
});
export const db = client.db();

// Concurrent health probes share one bounded round trip. An outage must
// never leave a rejected promise cached after the database recovers.
let probe: Promise<Document> | undefined;
export function ping() {
  return (probe ??= db.command({ ping: 1 }, { timeoutMS: 2500 }).finally(() => {
    probe = undefined;
  }));
}
