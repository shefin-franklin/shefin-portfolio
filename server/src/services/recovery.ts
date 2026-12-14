import { accountKey } from './identity.ts';
import { accounts } from '../config/database.ts';
import { credentials, digest, token } from '../utils/crypto.ts';
import { sendReset, mailtrapConfig } from './mailtrap.ts';
export async function requestReset(
  mail: NonNullable<ReturnType<typeof mailtrapConfig>>,
  email: string,
  application?: { id: string; name: string }
) {
  const id = accountKey(email, application?.id);
  const code = token();
  const result = await accounts.updateOne(
    { _id: id, suspended: { $ne: true } },
    { $set: { reset: digest(code), until: new Date(Date.now() + 900000) } }
  );
  // Keep the public response identical for known and unknown addresses.
  if (result.matchedCount)
    void sendReset(mail, email, code, fetch, application).catch(async () => {
      console.error('Mailtrap password recovery delivery failed');
      await accounts
        .updateOne({ _id: id, reset: digest(code) }, { $unset: { reset: 1, until: 1 } })
        .catch(() => console.error('Failed to invalidate undelivered reset'));
    });
}
export async function resetPassword(input: { code: string; password: string }, appId?: string) {
  const query = {
    appId: appId ?? { $exists: false },
    suspended: { $ne: true },
    reset: digest(input.code),
    until: { $gt: new Date() }
  };
  if (await accounts.findOne(query, { projection: { _id: 1 } })) {
    const change = await credentials(input.password);
    const result = await accounts.updateOne(
      { ...query, until: { $gt: new Date() } },
      {
        $set: change,
        $unset: { reset: 1, until: 1 }
      }
    );
    if (result.matchedCount) return true;
  }
  return false;
}
