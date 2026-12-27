import { removeForms } from '../models/forms.ts';
import { removeEvents } from '../models/events.ts';
import { reviewArtwork } from './artwork.ts';
import { accounts, sessions, type Account } from '../models/account.ts';
import { db } from '../lib/mongo.ts';
import { token } from '../utils/crypto.ts';
import { removeBio } from './bio.ts';
import { removeAccountLinks } from '../models/short-links.ts';

type Removal = {
  _id: string;
  accountId: string;
  owner: string;
  portfolio: boolean;
  retryAt: Date;
};
const removals = db.collection<Removal>('account_removals');

async function clean({ accountId, owner, portfolio }: Removal) {
  await Promise.all([
    reviewArtwork(owner),
    // Legacy sessions use the account document ID without an owner field.
    sessions.deleteMany({ email: accountId, $or: [{ owner }, { owner: { $exists: false } }] }),
    db.collection('oauth_flows').deleteMany({ owner }),
    ...(portfolio
      ? [
          db.collection('qr_codes').deleteMany({ creator: owner }),
          removeAccountLinks(owner),
          removeEvents(owner),
          removeForms(owner),
          db.collection<{ _id: string }>('resumes').deleteOne({ _id: owner }),
          db.collection('certificates').deleteMany({ owner }),
          removeBio(owner)
        ]
      : [])
  ]);
}

// Standalone MongoDB cannot transact across collections. Record the cleanup first,
// then remove only the exact account version whose credentials were checked.
// The session join immediately denies access once the account document is gone.
export async function removeAccount(account: Account) {
  const { _id, owner, version, email, appId } = account;
  const job = {
    _id: token(),
    accountId: _id,
    owner,
    portfolio: !appId,
    retryAt: new Date(Date.now() + 60000)
  };
  await removals.insertOne(job);
  const result = await accounts.deleteOne(
    { _id, owner, version, email, appId: appId ?? { $exists: false } },
    { timeoutMS: 10000 }
  );
  if (!result.deletedCount) {
    await removals.deleteOne({ _id: job['_id'] });
    return 'stale';
  }
  try {
    await clean(job);
    return 'removed';
  } catch {
    console.warn('Account cleanup deferred.');
    return 'pending';
  }
}

// Repeat after in-flight writes settle, including after a process restart.
// A job alone never authorises deleting an account or a live user's data.
export async function finishRemovals() {
  for await (const job of removals.find({ retryAt: { $lte: new Date() } }).limit(100)) {
    const exists = await accounts.findOne(
      { _id: job.accountId, owner: job.owner },
      { projection: { _id: 1 } }
    );
    if (!exists) {
      try {
        await clean(job);
      } catch {
        // One failed removal must not block unrelated users in the queue.
        await removals.updateOne(
          { _id: job['_id'] },
          { $set: { retryAt: new Date(Date.now() + 60000) } }
        );
        console.warn('Account cleanup still pending.');
        continue;
      }
    }
    await removals.deleteOne({ _id: job['_id'] });
  }
}
