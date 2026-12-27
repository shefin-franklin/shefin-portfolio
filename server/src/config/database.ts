import { accounts, sessions, verifications } from '../models/account.ts';
import { client, db } from '../lib/mongo.ts';

// Entry point for database setup and integration test fixtures.
export { accounts, sessions, client, db };
export { ping } from '../lib/mongo.ts';

export async function connect() {
  await client.connect();
  // Preserve legacy document IDs and session joins when an email changes.
  await accounts.updateMany({ email: { $exists: false } }, [
    { $set: { email: { $arrayElemAt: [{ $split: ['$_id', ':'] }, -1] } } }
  ]);
  // Backfill existing names, including deleted pages. A single unique multikey
  // index guards current and previous names against concurrent claims.
  const pages = db.collection('bio_pages');
  await pages.updateMany({ handle: { $type: 'string' }, handles: { $exists: false } }, [
    { $set: { handles: ['$handle'] } }
  ]);
  await Promise.all([
    db.collection('artwork_assets').createIndex({ cloud: 1, checkAt: 1 }),
    db.collection('artwork_assets').createIndex({ owner: 1 }),
    accounts.createIndex({ owner: 1 }),
    ...[
      'owner',
      'team.user',
      'guests.user',
      'guests.certificate',
      'guests.status',
      'details.start'
    ].map((key) => db.collection('events').createIndex({ [key]: 1 })),
    db.collection('resumes').createIndex({ id: 1 }, { unique: true }),
    db.collection('forms').createIndex({ owner: 1, slot: 1 }, { unique: true }),
    db.collection('forms').createIndex({ 'team.user': 1 }),
    db.collection('forms').createIndex({ 'rows.certificate': 1 }),
    db.collection('certificates').createIndex({ owner: 1, created: -1 }),
    db.collection('certificates').createIndex({ 'recipients.id': 1 }, { unique: true }),
    pages.createIndex({ handles: 1 }, { sparse: true, unique: true }),
    ...['portfolio_backups', 'activity', 'visits', 'inbox', 'live_versions', 'qr_codes'].map(
      (name) => db.collection(name).createIndex({ expires: 1 }, { expireAfterSeconds: 0 })
    ),
    db.collection('bio_pages').createIndex({ handle: 1 }, { sparse: true, unique: true }),
    db.collection('bio_pages').createIndex({ reportedAt: -1 }),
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
