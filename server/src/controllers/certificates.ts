import { forms } from '../models/forms.ts';
import { events, activeOwner } from '../models/events.ts';
import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { db } from '../lib/mongo.ts';
import { member } from '../services/tool-session.ts';
import { batchSize, type CertificateBatch } from '../shared/certificates.ts';

const batches = db.collection<CertificateBatch & { owner: string; created: Date }>('certificates');
const line = z
  .string()
  .trim()
  .min(1)
  .max(90)
  .regex(/^[^\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}\uFFFD]+$/u);
const issue = z.strictObject({
  member: z.string(),
  issuer: line,
  title: line,
  date: z.iso.date(),
  names: z.array(line).min(1).max(batchSize)
});
const changed = { error: 'Account changed. Reload and try again.' };
export const verifyCertificate: RequestHandler = async (req, res) => {
  const id = z.uuid().parse(req.params.token);
  const batch = await batches.findOne(
    { 'recipients.id': id },
    { projection: { 'recipients.$': 1, title: 1, issuer: 1, date: 1 } }
  );
  if (!batch) {
    const form = await forms.findOne(
      { 'rows.certificate': id },
      { projection: { 'rows.$': 1, owner: 1, 'config.title': 1, 'config.issuer': 1 } }
    );
    if (form && (await activeOwner(form.owner)))
      return res.json({
        name: form.rows[0].name,
        title: form.config.title,
        issuer: form.config.issuer,
        date: form.rows[0].at.slice(0, 10)
      });
    const event = await events.findOne(
      { 'guests.certificate': id, phase: { $ne: 'cancelled' } },
      { projection: { 'guests.$': 1, owner: 1, 'details.title': 1, 'details.host': 1 } }
    );
    if (!event || !event.guests[0].checked || !(await activeOwner(event.owner)))
      return res.status(404).json({ error: 'No active certificate found.' });
    return res.json({
      name: event.guests[0].name,
      title: event.details.title,
      issuer: event.details.host,
      date: event.guests[0].certificateDate ?? event.guests[0].checked.slice(0, 10)
    });
  }
  const { issuer, title, date, recipients } = batch;
  res.json({ name: recipients[0].name, issuer, title, date });
};
export const listBatches: RequestHandler = async (req, res) => {
  if (req.query.member !== member(req)) return res.status(409).json(changed);
  const records = await batches
    .find({ owner: req.account.owner }, { projection: { owner: 0, created: 0 } })
    .sort({ created: -1 })
    .toArray();
  res.json(records);
};
export const issueBatch: RequestHandler = async (req, res) => {
  const input = issue.parse(req.body);
  if (input.member !== member(req)) return res.status(409).json(changed);
  const owner = req.account.owner;
  if ((await batches.countDocuments({ owner }, { limit: 50 })) >= 50)
    return res
      .status(409)
      .json({ error: 'Revoke an older batch before issuing more than 50 batches.' });
  const { names, title, date, issuer } = input;
  const batch = {
    _id: randomUUID(),
    title,
    date,
    issuer,
    recipients: names.map((name) => ({ name, id: randomUUID() }))
  };
  await batches.insertOne({ ...batch, owner, created: new Date() });
  res.status(201).json(batch);
};
export const revokeBatch: RequestHandler = async (req, res) => {
  const input = z.strictObject({ member: z.string(), batch: z.uuid() }).parse(req.body);
  if (input.member !== member(req)) return res.status(409).json(changed);
  await batches.deleteOne({ _id: input.batch, owner: req.account.owner });
  res.status(204).end();
};
