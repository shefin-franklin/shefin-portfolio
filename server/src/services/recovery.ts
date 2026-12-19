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
  const result = await accounts.updateOne(filter, {
    $set: { reset, until: new Date(Date.now() + 900000) }
  });
  if (!result.matchedCount) return false;
  const delivery = sendReset(mail, email, code, fetch, application).catch(async () => {
    await accounts.updateOne({ reset }, { $unset: { reset: 1, until: 1 } });
    throw new ResetDeliveryError('Reset delivery failed');
  });
  // Public recovery never discloses whether an address exists.
  if (owner) await delivery;
  else void delivery.catch(() => console.error('Password recovery delivery failed'));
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
