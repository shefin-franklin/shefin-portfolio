import { keepCovers } from './covers.ts';
import { initial } from '../portfolio-defaults.ts';
import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { accounts, db } from '../config/database.ts';
import { portfolioSchema, type Portfolio } from '../portfolio-schema.ts';

import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';

import { reserved, teamRole } from '../services/identity.ts';
import {
  isAdmin,
  areas,
  canEdit,
  mayReview,
  mergeArea,
  reviewer,
  visibleSite,
  type ReviewData,
  type Role,
  type WorkingCopy,
  type Submission
} from '../workflow.ts';

type Stored = Portfolio & {
  _id: string;
  submissions?: Submission[];
  history?: ReviewData['history'];
};
const collection = db.collection<Stored>('portfolio');
async function load() {
  const doc = await collection.findOne({ _id: 'site' });
  return {
    approved: portfolioSchema.parse(doc ?? initial),
    submissions: doc?.submissions ?? [],
    history: doc?.history ?? []
  };
}
function working(data: Awaited<ReturnType<typeof load>>, role: Role) {
  return visibleSite(
    data.submissions.reduce(
      (site, request) => mergeArea(site, request.proposed, request.area),
      data.approved
    ),
    role
  );
}
function editorView(data: State, role: Role, email: string): WorkingCopy {
  if (isAdmin(role))
    return {
      ...data.approved,
      direct: true,
      conflicts: Object.fromEntries(data.submissions.map((s) => [s.area, s.id]))
    };
  const site = working(data, role);
  const locked: WorkingCopy['locked'] = {};
  const pending: WorkingCopy['pending'] = {};
  for (const area of ['blog', 'projects'] as const) {
    const submission = data.submissions.find((s) => s.area === area);
    if (!canEdit(role, area) || !submission) continue;
    if (submission.author !== email) locked[area] = submission.author;
    const previous = new Map(data.approved[area].map((entry) => [entry.slug, entry]));
    pending[area] = site[area]
      .filter((entry) => !isDeepStrictEqual(entry, previous.get(entry.slug)))
      .map((entry) => entry.slug);
  }
  return { ...site, pending, locked };
}
export const readPortfolio: RequestHandler = async (req, res) => {
  res.json(editorView(await load(), teamRole(req.account), req.account.email));
};
export const publishedPortfolio: RequestHandler = async (_req, res) => {
  const live = await collection.findOne(
    { _id: 'site' },
    { projection: { submissions: 0, history: 0 } }
  );
  const site = portfolioSchema.parse(live ?? initial);
  res.json({
    ...site,
    projects: site.projects.filter((item) => item.published),
    blog: site.blog.filter((item) => item.published)
  });
};
// Long polling works through the frontend proxy without streaming support.
// Notify local readers on commit and check for writes from other API instances.
const waiting = new Set<(revision: number) => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function notify(revision: number) {
  for (const send of waiting) send(revision);
}
async function latestRevision() {
  const site = await collection.findOne({ _id: 'site' }, { projection: { revision: 1 } });
  return site?.revision ?? initial.revision;
}
export const watchPortfolio: RequestHandler = async (req, res) => {
  const since = Number(req.query.since);
  if (!Number.isSafeInteger(since) || since < 0)
    return res.status(400).json({ error: 'Invalid revision.' });
  function finish(revision: number) {
    if (!waiting.delete(send)) return;
    clearTimeout(timeout);
    if (!waiting.size) {
      clearInterval(timer);
      timer = undefined;
    }
    if (!res.destroyed) res.json({ revision });
  }
  function send(revision: number) {
    if (revision !== since) finish(revision);
  }
  const timeout = setTimeout(() => finish(since), 20000);
  res.once('close', () => finish(since));
  waiting.add(send);
  timer ??= setInterval(() => {
    latestRevision()
      .then(notify)
      .catch(() => {
        // Allow outstanding requests to time out and reconnect.
      });
  }, 5000);
  try {
    send(await latestRevision());
  } catch {
    finish(since);
  }
};

type State = Awaited<ReturnType<typeof load>>;
async function commit(state: State) {
  const { revision } = state.approved;
  state.approved.revision++;
  try {
    const write = await collection.replaceOne(
      { _id: 'site', revision },
      { ...state.approved, submissions: state.submissions, history: state.history },
      { upsert: revision === 0 }
    );
    if (write.matchedCount || write.upsertedCount) {
      notify(revision + 1);
      return true;
    }
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
  }
  return false;
}
const stale = { error: 'This request has changed. Refresh before continuing.' };
export const savePortfolio: RequestHandler = async (req, res) => {
  const role = teamRole(req.account);
  if (reviewer(role)) return res.status(403).json({ error: 'Reviewers cannot edit submissions.' });
  const site = portfolioSchema.parse(req.body);
  const state = await load();
  const current = isAdmin(role) ? state.approved : working(state, role);
  if (site.revision !== current.revision) return res.status(409).json(stale);
  const changed = areas.filter(
    (area) => !isDeepStrictEqual(mergeArea(current, site, area), current)
  );
  if (changed.some((area) => !canEdit(role, area)))
    return res.status(403).json({ error: 'This section is outside your role.' });
  if (!changed.length) return res.json(editorView(state, role, req.account.email));
  if (changed.length !== 1)
    return res.status(400).json({ error: 'Submit changes to one section at a time.' });
  const area = changed[0];
  const previous = state.submissions.find((s) => s.area === area);
  if (
    previous &&
    (isAdmin(role) ? req.body.supersede !== previous.id : previous.author !== req.account.email)
  )
    return res.status(409).json({
      error: isAdmin(role)
        ? 'A review is open in this section. Refresh before replacing it.'
        : 'Another editor has this section in review.'
    });

  // Any combination of pending sections may be approved independently.
  // Reserve enough space for the next edit, including conflict metadata.
  const next = mergeArea(state.approved, site, area);
  const bytes = (value: Portfolio) => Buffer.byteLength(JSON.stringify(value));
  let largest = bytes(next);
  for (const other of state.submissions) {
    if (other.area === area) continue;
    largest += Math.max(0, bytes(mergeArea(next, other.proposed, other.area)) - bytes(next));
  }
  if (largest > 1024 * 1024 - 256)
    return res.status(413).json({ error: 'Combined portfolio exceeds 1 MB.' });
  if (area !== 'profile') {
    const existing = new Set(
      [...current[area], ...state.approved[area]].map((entry) => entry.coverImage)
    );
    const added = site[area].flatMap((entry) =>
      entry.coverImage && !existing.has(entry.coverImage) ? [entry.coverImage] : []
    );
    if (!(await keepCovers(added, req.account.owner, area)))
      return res
        .status(409)
        .json({ error: 'Cover unavailable. Generate a new image or choose a local illustration.' });
  }
  if (isAdmin(role)) {
    state.approved = next;
    state.submissions = state.submissions.filter((s) => s.area !== area);
    state.history.unshift({
      area,
      author: req.account.email,
      by: req.account.email,
      at: new Date().toISOString(),
      decision: previous
        ? 'Saved directly, replacing the submission by ' + previous.author
        : 'Saved directly'
    });
    state.history = state.history.slice(0, 50);
    if (!(await commit(state))) return res.status(409).json(stale);
    return res.json(editorView(state, role, req.account.email));
  }
  // Store only this section. Changes always invalidate earlier approvals.
  const proposed = {
    ...site,
    blog: area === 'blog' ? site.blog : [],
    projects: area === 'projects' ? site.projects : []
  };
  state.submissions = state.submissions.filter((s) => s.area !== area);
  state.submissions.push({
    id: randomUUID(),
    area,
    author: req.account.email,
    submitted: new Date().toISOString(),
    proposed
  });
  if (!(await commit(state))) return res.status(409).json(stale);
  res.json(editorView(state, role, req.account.email));
};

export const reviews: RequestHandler = async (req, res) => {
  const role = teamRole(req.account);
  const data = await load();
  const all = reviewer(role) || isAdmin(role);
  const access = all
    ? await accounts
        .find(
          { appId: { $exists: false }, accessRequest: { $exists: true } },
          { projection: { email: 1, accessRequest: 1 } }
        )
        .toArray()
    : [];
  res.json({
    role,
    email: req.account.email,
    approved: visibleSite(data.approved, role),
    submissions: data.submissions.filter((s) => all || canEdit(role, s.area)),
    history: data.history.filter((s) => all || canEdit(role, s.area)),
    access: access.map((a) => ({ ...a.accessRequest!, target: a.email }))
  } satisfies ReviewData);
};
async function activeRole(email: string) {
  const account = await accounts.findOne({ email, appId: { $exists: false } });
  return account ? teamRole(account) : 'Member';
}
export const decide: RequestHandler = async (req, res) => {
  const { id, action, note } = z
    .object({
      id: z.uuid(),
      action: z.enum(['approve', 'return', 'withdraw']),
      note: z.string().trim().max(500).default('')
    })
    .parse(req.body);
  if (action === 'return' && !note)
    return res.status(400).json({ error: 'Explain what needs to change.' });
  const role = teamRole(req.account),
    email = req.account.email;
  const state = await load();
  const submission = state.submissions.find((s) => s.id === id);
  const target = submission
    ? null
    : await accounts.findOne({ 'accessRequest.id': id, appId: { $exists: false } });
  const request = submission ?? target?.accessRequest;
  if (!request) return res.status(409).json(stale);
  if (target && reserved(target.email, target.appId))
    return res.status(403).json({ error: 'Owner accounts are protected.' });
  if (
    action === 'withdraw'
      ? request.author !== email && !isAdmin(role)
      : !mayReview(role, email, request, target?.email)
  )
    return res.status(403).json({ error: 'You cannot make this decision.' });
  if (action === 'approve' && !isAdmin(role)) {
    const author = await activeRole(request.author);
    if (
      (submission ? !canEdit(author, submission.area) : author !== 'Owner') ||
      (request.lead && (await activeRole(request.lead)) !== 'Team lead')
    )
      return res.status(409).json({ error: 'A required role changed. Withdraw and resubmit.' });
  }
  const final = action === 'approve' && (isAdmin(role) || role === 'Manager');
  // Rotate the decision id so stale tabs cannot repeat a transition.
  const update = action === 'return' ? { feedback: note } : { lead: email };
  if (submission) {
    if (final) state.approved = mergeArea(state.approved, submission.proposed, submission.area);
    state.history = [
      {
        area: submission.area,
        author: submission.author,
        lead: submission.lead,
        by: email,
        at: new Date().toISOString(),
        decision: final
          ? 'Approved'
          : action === 'approve'
            ? 'Lead approved'
            : action === 'return'
              ? 'Changes requested: ' + note
              : 'Withdrawn'
      },
      ...state.history
    ].slice(0, 50);
    if (final || action === 'withdraw')
      state.submissions = state.submissions.filter((s) => s.id !== id);
    else Object.assign(submission, update, { id: randomUUID() });
    if (!(await commit(state))) return res.status(409).json(stale);
  } else if (target?.accessRequest) {
    const { matchedCount } = await accounts.updateOne(
      {
        owner: target.owner,
        appId: { $exists: false },
        email: target.email,
        'accessRequest.id': id
      },
      final
        ? {
            $set: {
              access: target.accessRequest.access,
              grantedBy: isAdmin(role) ? email : request.lead + ' and ' + email,
              version: randomUUID()
            },
            $unset: { accessRequest: 1 }
          }
        : action === 'withdraw'
          ? { $unset: { accessRequest: 1 } }
          : { $set: { accessRequest: { ...target.accessRequest, ...update, id: randomUUID() } } }
    );
    if (!matchedCount) return res.status(409).json(stale);
  }
  res.json({ ok: true });
};
