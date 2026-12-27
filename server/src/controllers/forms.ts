import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { RequestHandler, Request } from 'express';
import { z } from 'zod';
import { forms, access, check, type FormRecord } from '../models/forms.ts';
import { activeOwner, events } from '../models/events.ts';
import { accounts } from '../models/account.ts';
import {
  definition,
  email,
  submission,
  evaluate,
  issue,
  type Entry,
  type Definition,
  type Workspace
} from '../shared/forms.ts';
import { token, digest } from '../utils/crypto.ts';
import { reviewArtwork, saveArtwork } from '../services/artwork.ts';
import { mailtrapConfig } from '../services/mailtrap.ts';
import { notices, receiver } from '../services/form-notices.ts';

const id = z.uuid();
const stale = 'This form changed. Reload before continuing.';
async function load(req: Request) {
  const f = await forms.findOne({ _id: id.parse(req.params.id) }, { projection: { rows: 0 } });
  const owner = f && (await activeOwner(f.owner));
  check(f && owner, 'Form unavailable.', 404);
  return { f, owner };
}
function workspace(f: FormRecord, user: string, address: string): Workspace {
  const role = access(f, user);
  check(role, 'Team access required.', 403);
  return {
    id: f['_id'],
    version: f.version,
    role,
    config: f.config,
    live: f.live,
    count: f.count,
    team: role === 'owner' ? f.team.map(({ role, email }) => ({ role, email })) : [],
    hasKey: !!f.key,
    hookReady: !!receiver(address),
    mailReady: !!mailtrapConfig(process.env)
  };
}
async function validate(d: Definition, owner: string, old?: Definition) {
  const problem = issue(d);
  check(!problem, problem, 400);
  if (d.event)
    check(
      await events.findOne(
        { _id: d.event, owner, phase: { $in: ['open', 'paused'] } },
        { projection: { _id: 1 } }
      ),
      'Choose a published event you own.',
      400
    );
  await saveArtwork(owner, d, old ? [old] : []);
}
export const mine: RequestHandler = async (req, res) => {
  const user = req.account.owner;
  const data = await forms
    .find(
      { $or: [{ owner: user }, { 'team.user': user }] },
      { projection: { owner: 1, team: 1, live: 1, count: 1, 'config.title': 1 } }
    )
    .toArray();
  res.json(
    data.map((f) => ({
      id: f['_id'],
      title: f.config.title,
      live: f.live,
      count: f.count,
      role: access(f, user)
    }))
  );
};
export const create: RequestHandler = async (req, res) => {
  const owner = req.account.owner;
  const config = definition.parse(req.body);
  const occupied = await forms.distinct('slot', { owner });
  const slot = Array.from({ length: 20 }, (_, i) => i).find((i) => !occupied.includes(i));
  check(slot !== undefined, 'The free plan supports 20 forms. Delete one before creating another.');
  await validate(config, owner);
  const f: FormRecord = {
    _id: randomUUID(),
    slot,
    owner,
    version: 1,
    team: [],
    live: false,
    count: 0,
    bytes: 0,
    rows: [],
    config
  };
  await forms.insertOne(f);
  res.status(201).json(workspace(f, owner, req.account.email));
};
export const detail: RequestHandler = async (req, res) => {
  const { f, owner } = await load(req);
  res.json(workspace(f, req.account.owner, owner.email));
};
const version = z.int().positive();
const command = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('save'), version, config: definition }),
  z.strictObject({
    op: z.literal('team'),
    version,
    email,
    role: z.enum(['editor', 'viewer', 'remove'])
  }),
  z.strictObject({ op: z.enum(['publish', 'pause', 'delete', 'key', 'revoke']), version }),
  z.strictObject({ op: z.literal('remove'), version, response: id })
]);
export const update: RequestHandler = async (req, res) => {
  const { f, owner } = await load(req);
  const role = access(f, req.account.owner);
  const cmd = command.parse(req.body);
  check(
    role === 'owner' || (role === 'editor' && cmd.op === 'save'),
    'Owner permission required.',
    403
  );
  check(f.version === cmd.version, stale);
  const filter = { _id: f['_id'], version: f.version, count: f.count };
  if (cmd.op === 'delete') {
    check((await forms.deleteOne(filter)).deletedCount, stale);
    await reviewArtwork(f.owner);
    return res.json({ deleted: true });
  }
  let secret: string | undefined;
  if (cmd.op === 'save') {
    const d = cmd.config;
    if (role !== 'owner')
      check(
        d.notify === f.config.notify &&
          d.hook === f.config.hook &&
          d.issuer === f.config.issuer &&
          d.event === f.config.event,
        'Only owners manage integrations.',
        403
      );
    check(!f.live, 'Pause before editing.');
    check(d.limit >= f.count, 'The limit cannot be below the current response count.');
    if (f.count)
      check(
        isDeepStrictEqual(d.questions, f.config.questions) &&
          d.quiz === f.config.quiz &&
          d.issuer === f.config.issuer &&
          d.title === f.config.title &&
          d.pass === f.config.pass,
        'Duplicate the form to change questions or certificates after submissions.'
      );
    await validate(d, f.owner, f.config);
    f.config = d;
  } else if (cmd.op === 'team') {
    f.team = f.team.filter((t) => t.email !== cmd.email);
    if (cmd.role !== 'remove') {
      const user = await accounts.findOne(
        {
          email: cmd.email,
          appId: { $exists: false },
          suspended: { $ne: true },
          emailVerifiedAt: { $exists: true }
        },
        { projection: { owner: 1 } }
      );
      check(user && user.owner !== f.owner, 'Choose another verified portfolio account.', 400);
      f.team = f.team.filter((t) => t.user !== user.owner);
      check(f.team.length < 10, 'Up to ten collaborators.');
      f.team.push({ email: cmd.email, role: cmd.role, user: user.owner });
    }
  } else if (cmd.op === 'remove') {
    const current = await forms.findOne(
      { ...filter, 'rows.id': cmd.response },
      { projection: { 'rows.$': 1 } }
    );
    check(current, stale);
    const row = current.rows[0];
    check(
      (
        await forms.updateOne(filter, {
          $pull: { rows: { id: cmd.response } },
          $inc: { version: 1, count: -1, bytes: -Buffer.byteLength(JSON.stringify(row)) }
        })
      ).matchedCount,
      stale
    );
    return res.json({ removed: true });
  } else if (cmd.op === 'key') {
    secret = token();
    f.key = digest(secret);
  } else if (cmd.op === 'revoke') f.key = '';
  else {
    f.live = cmd.op === 'publish';
    if (f.live)
      check(
        !f.config.deadline || Date.parse(f.config.deadline) > Date.now(),
        'Choose a future deadline.'
      );
  }
  const updated = await forms.findOneAndUpdate(
    filter,
    {
      $set: { live: f.live, config: f.config, team: f.team, key: f.key ?? '' },
      $inc: { version: 1 }
    },
    { returnDocument: 'after', projection: { rows: 0 } }
  );
  check(updated, stale);
  res.json({ ...workspace(updated, req.account.owner, owner.email), secret });
};

function open(f: FormRecord) {
  check(f.live, 'This form is not accepting responses.', 404);
  check(f.count < f.config.limit, 'This form is full.');
  check(
    !f.config.deadline || Date.parse(f.config.deadline) > Date.now(),
    'The deadline has passed.'
  );
}
export const publicForm: RequestHandler = async (req, res) => {
  const { f } = await load(req);
  open(f);
  const { notify: _mail, hook: _hook, ...data } = f.config;
  res.json({
    ...data,
    questions: data.questions.map((q) => ({ ...q, correct: '' })),
    version: f.version
  });
};
export const submit: RequestHandler = async (req, res) => {
  const { f, owner } = await load(req);
  open(f);
  const input = submission.parse(req.body);
  check(input.version === f.version, stale);
  const d = f.config;
  const result = evaluate(d.questions, input.answers, d.quiz);
  check(result.answers, result.error ?? 'Check your answers.', 400);
  const { answers, score, total } = result;
  const row: Entry = {
    id: randomUUID(),
    name: input.name,
    email: input.email,
    at: new Date().toISOString(),
    answers,
    score,
    total
  };
  const file = d.questions.find((q) => q.kind === 'file');
  if (file && answers[file.id]) {
    row.attachment = String(answers[file.id]);
    answers[file.id] = 'Attachment (' + row.attachment.slice(5, row.attachment.indexOf(';')) + ')';
  }
  if (d.issuer && (!total || score * 100 >= total * d.pass)) row.certificate = randomUUID();
  const size = Buffer.byteLength(JSON.stringify(row));
  // Capacity, quota, duplicate checks and the response commit share one atomic write.
  const saved = await forms.updateOne(
    {
      _id: f['_id'],
      live: true,
      version: f.version,
      count: { $lt: d.limit },
      bytes: { $lte: 10000000 - size },
      ...(d.unique && { 'rows.email': { $ne: input.email } })
    },
    { $push: { rows: row }, $inc: { count: 1, bytes: size } }
  );
  check(saved.matchedCount, 'Already submitted, form changed or capacity reached.');
  void notices(f, row, owner.email).catch(() =>
    console.warn('FormForge notification unavailable.')
  );
  res
    .status(201)
    .json({ id: row.id, score, total, certificate: row.certificate, date: row.at.slice(0, 10) });
};
export const responses: RequestHandler = async (req, res) => {
  const { f } = await load(req);
  if (req.account) check(access(f, req.account.owner), 'Team access required.', 403);
  else
    check(
      f.key && digest((req.get('authorization') ?? '').replace(/^Bearer /, '')) === f.key,
      'Invalid API token.',
      401
    );
  const record = await forms.findOne(
    { _id: f['_id'], version: f.version },
    { projection: { 'rows.attachment': 0, config: 0 } }
  );
  check(record, stale);
  res.json({
    version: f.version,
    bytes: record.bytes,
    rows: record.rows,
    fields: f.config.questions.map(({ id, label }) => ({ id, label }))
  });
};
export const attachment: RequestHandler = async (req, res) => {
  const { f } = await load(req);
  check(access(f, req.account.owner), 'Team access required.', 403);
  const record = await forms.findOne(
    { _id: f['_id'], version: f.version, 'rows.id': id.parse(req.params.row) },
    { projection: { 'rows.$': 1 } }
  );
  const data = record?.rows[0]?.attachment;
  check(data, 'File not found.', 404);
  res.json({ data });
};
