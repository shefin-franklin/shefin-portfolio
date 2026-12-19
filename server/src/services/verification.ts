import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { MongoServerError } from 'mongodb';
import { verifications } from '../config/database.ts';
import { accountKey } from './identity.ts';
import { token } from '../utils/crypto.ts';
import { MailDeliveryError, sendVerification, type mailtrapConfig } from './mailtrap.ts';

const key = process.env.JWT_SECRET || token();
function signature(challengeId: string, nonce: string, code: string) {
  const purpose = challengeId.startsWith('delete:') ? 'deletion' : 'signup';
  return createHmac('sha256', key)
    .update(JSON.stringify([purpose, challengeId, nonce, code]))
    .digest();
}

export async function issueCode(
  mail: NonNullable<ReturnType<typeof mailtrapConfig>>,
  recipient: string,
  application?: { id: string; name: string },
  deletionKey?: string
) {
  const challengeId = deletionKey ?? accountKey(recipient, application?.id);
  const code = randomInt(1000000).toString().padStart(6, '0');
  const nonce = token();
  const now = Date.now();
  const challenge = {
    nonce,
    signature: signature(challengeId, nonce, code).toString('hex'),
    remaining: 5,
    resendAt: new Date(now + 60000),
    expires: new Date(now + 600000)
  };
  // A concurrent request inside the cooldown collides with the unique challenge key.
  try {
    await verifications.updateOne(
      { _id: challengeId, resendAt: { $lte: new Date(now) } },
      { $set: challenge },
      { upsert: true }
    );
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) return 'cooldown';
    throw error;
  }
  try {
    await sendVerification(mail, recipient, code, application?.name, !!deletionKey);
    return 'sent';
  } catch (error) {
    // Keep OTPs, recipient addresses and provider response bodies out of logs.
    const status = error instanceof MailDeliveryError ? error.status : undefined;
    const hints: Record<number, string> = {
      401: 'Check MAILTRAP_API_TOKEN.',
      403: 'Check token permissions and the verified sender domain.',
      422: 'Check MAIL_FROM and the message fields.',
      429: 'Check sending limits and quota.'
    };
    console.error(
      'Mailtrap verification failed',
      mail.sandbox ? 'sandbox' : 'live',
      status ?? 'network or response error',
      status ? (hints[status] ?? '') : ''
    );

    await verifications.deleteOne({ _id: challengeId, nonce });
    return 'failed';
  }
}

export async function consumeCode(challengeId: string, code: string) {
  // Reserve one attempt atomically, even for simultaneous submissions.
  const challenge = await verifications.findOneAndUpdate(
    { _id: challengeId, expires: { $gt: new Date() }, remaining: { $gt: 0 } },
    { $inc: { remaining: -1 } },
    { returnDocument: 'before' }
  );
  if (
    !challenge ||
    !timingSafeEqual(
      signature(challengeId, challenge.nonce, code),
      Buffer.from(challenge.signature, 'hex')
    )
  )
    return false;
  const result = await verifications.deleteOne({
    _id: challengeId,
    nonce: challenge.nonce,
    expires: { $gt: new Date() }
  });
  return result.deletedCount === 1;
}
