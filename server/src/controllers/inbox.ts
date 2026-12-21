import type { RequestHandler } from 'express';
import { z } from 'zod';
import { expiry } from '../services/activity.ts';
import { mailtrapConfig, sendContactReply } from '../services/mailtrap.ts';
import { email } from '../schemas/input.ts';
import { ObjectId } from 'mongodb';
import { inbox, retained } from '../models/site-tools.ts';

export const contact: RequestHandler = async (req, res) => {
  const fields = z
    .object({
      name: z.string().trim().min(1).max(80),
      email,
      message: z.string().trim().min(5).max(3000)
    })
    .parse(req.body);
  await inbox.insertOne({ ...fields, status: 'New', at: new Date(), expires: expiry(180) });
  res.status(201).json({ ok: true });
};

const available = () => ({
  $or: [{ sending: { $exists: false } }, { 'sending.until': { $lte: new Date() } }]
});
export const reply: RequestHandler = async (req, res) => {
  const { id, replyId, subject, message, sandbox } = z
    .strictObject({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      replyId: z.uuid(),
      subject: z
        .string()
        .trim()
        .min(1)
        .max(150)
        .regex(/^[^\r\n]+$/),
      message: z.string().trim().min(1).max(4000),
      sandbox: z.boolean()
    })
    .parse(req.body);
  const config = mailtrapConfig(process.env);
  if (!config) return res.status(503).json({ error: 'Configure Mailtrap before sending replies.' });
  if (config.sandbox !== sandbox)
    return res.status(409).json({ error: 'Email delivery mode changed. Refresh before sending.' });
  const enquiryId = new ObjectId(id);
  // Reserve the enquiry across API replicas. A short lease allows recovery after a crash.
  const letter = await inbox.findOneAndUpdate(
    {
      _id: enquiryId,
      ...available(),
      'replies.id': { $ne: replyId },
      ...retained()
    },
    { $set: { sending: { id: replyId, until: new Date(Date.now() + 60000) } } }
  );
  if (!letter) {
    const existing = await inbox.findOne({ _id: enquiryId, ...retained() });
    if (!existing)
      return res.status(404).json({ error: 'This enquiry has expired or was deleted.' });
    const prior = existing.replies?.find((r) => r.id === replyId);
    if (prior) {
      if (prior.subject !== subject || prior.message !== message || prior.sandbox !== sandbox)
        return res.status(409).json({
          error: 'This reply was already sent. Open a new reply to send another message.'
        });
      return res.json({ ok: true, sandbox });
    }
    return res
      .status(409)
      .json({ error: 'A reply is already being sent. Refresh before trying again.' });
  }
  const lock = { _id: enquiryId, 'sending.id': replyId };
  try {
    await sendContactReply(config, letter.email, subject, message);
  } catch {
    await inbox.updateOne(lock, { $unset: { sending: 1 } });
    return res
      .status(502)
      .json({ error: 'Mailtrap did not confirm the reply. Check delivery before retrying.' });
  }
  const record = { id: replyId, subject, message, sandbox, by: req.account.email, at: new Date() };
  const saved = await inbox.updateOne(lock, {
    $unset: { sending: 1 },
    $push: { replies: { $each: [record], $slice: -20 } },
    ...(!sandbox && letter.status === 'New' && { $set: { status: 'Read' } })
  });
  if (!saved.matchedCount)
    return res.status(409).json({
      error: 'Mailtrap accepted the reply but history could not be updated. Do not resend.'
    });
  res.json({ ok: true, sandbox });
};
export const mailAction: RequestHandler = async (req, res) => {
  const { id, status } = z
    .object({
      id: z.string().regex(/^[a-f0-9]{24}$/),
      status: z.enum(['New', 'Read', 'Archived', 'Delete'])
    })
    .parse(req.body);
  const filter = { _id: new ObjectId(id), ...retained(), ...available() };
  const changed =
    status === 'Delete'
      ? (await inbox.deleteOne(filter)).deletedCount
      : (await inbox.updateOne(filter, { $set: { status } })).matchedCount;
  if (!changed)
    return res
      .status(409)
      .json({ error: 'Message unavailable or sending a reply. Refresh and retry.' });
  res.json({ ok: true });
};
