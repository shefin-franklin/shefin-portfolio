import { MongoServerError } from 'mongodb';
import { accounts } from '../config/database.ts';
import { credentials, digest, token } from '../utils/crypto.ts';
import { sendReset, mailtrapConfig } from './mailtrap.ts';
import { reserved } from './identity.ts';

export class ResetDeliveryError extends Error {}

export async function requestReset(
  mail: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  application?: { id: string; name: string },
  owner?: string
) {
  const code = token();
  const reset = digest(code);
  const filter = {
    email,
    appId: application?.id ?? { $exists: false },
    suspended: { $ne: true },
    invited: { $ne: true },
    ...(owner && { owner })
  };
  // Keep the last delivered link valid until the provider accepts its replacement.
  // A delayed response cannot override a newer request or a credential change.
  const account = await accounts.findOneAndUpdate(
    filter,
    { $set: { resetRequest: reset } },
    { projection: { version: 1 } }
  );
  if (!account) return false;
  const pending = { ...filter, version: account.version, resetRequest: reset };
  async function deliver() {
    try {
      await sendReset(mail, email, code, fetch, application);
    } catch {
      await accounts.updateOne(pending, { $unset: { resetRequest: 1 } });
      throw new ResetDeliveryError('Reset delivery failed');
    }
    const saved = await accounts.updateOne(pending, {
      $set: { reset, until: new Date(Date.now() + 900000) },
      $unset: { resetRequest: 1 }
    });
    return !!saved.matchedCount;
  }
  // Public recovery never discloses whether an address exists.
  if (owner) return deliver();
  void deliver().catch(() => console.error('Password recovery delivery failed'));
  return true;
}

export async function resetPassword(input: { code: string; password: string }, appId?: string) {
  const hash = digest(input.code);
  const scope = { appId: appId ?? { $exists: false }, suspended: { $ne: true } };
  const setup = { 'setup.hash': hash, 'setup.until': { $gt: new Date() } };
  const account = await accounts.findOne({
    ...scope,
    $or: [setup, { reset: hash, until: { $gt: new Date() } }]
  });
  if (!account) return false;
  const target = account.setup?.hash === hash ? account.setup.email : undefined;
  if (target && reserved(target, appId)) return false;
  const change = await credentials(input.password);
  const now = new Date();
  try {
    const result = await accounts.updateOne(
      {
        ...scope,
        owner: account.owner,
        version: account.version,
        ...(target
          ? { ...setup, 'setup.until': { $gt: now } }
          : { reset: hash, until: { $gt: now } })
      },
      {
        $set: { ...change, emailVerifiedAt: now, ...(target && { email: target }) },
        $unset: {
          approval: 1,
          setup: 1,
          invited: 1,
          resetRequest: 1,
          reset: 1,
          until: 1,
          socialOnly: 1,
          ...(target && target !== account.email && { providers: 1, newsletter: 1 })
        }
      }
    );
    return result.matchedCount ? { email: target ?? account.email, owner: account.owner } : false;
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return 'conflict';
    throw error;
  }
}
