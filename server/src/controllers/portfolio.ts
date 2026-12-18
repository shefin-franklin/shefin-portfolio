import type { RequestHandler } from 'express';
import { accounts } from '../config/database.ts';
import { portfolioSchema } from '../portfolio-schema.ts';

import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';

import { reserved, teamRole, roleChange } from '../services/identity.ts';
import {
  isAdmin,
  areas,
  canEdit,
  mayReview,
  mergeArea,
  reviewer,
  visibleSite,
  type ReviewData
} from '../workflow.ts';

import {
  load,
  loadPublished,
  commit,
  subscribe,
  latestRevision
} from '../services/portfolio-store.ts';
import { editorView, working, fitsPortfolio } from '../services/portfolio-workflow.ts';

export const readPortfolio: RequestHandler = async (req, res) => {
  res.json(editorView(await load(), teamRole(req.account), req.account.email));
};
export const publishedPortfolio: RequestHandler = async (_req, res) => {
  const site = await loadPublished();
  if (site.maintenance) {
    res.set('Retry-After', '60');
    return res.status(503).json({ maintenance: true, revision: site.revision });
  }
  res.json(site);
};

export const watchPortfolio: RequestHandler = async (req, res) => {
  const since =
    typeof req.query.since === 'string' && /^\d+$/.test(req.query.since)
      ? Number(req.query.since)
      : NaN;
  if (!Number.isSafeInteger(since) || since < 0)
    return res.status(400).json({ error: 'Invalid revision.' });
  // A timeout is a successful heartbeat. A failed read must trigger client backoff.
  function release() {
    if (finished) return false;
    finished = true;
    unsubscribe();
    clearTimeout(timeout);
    return true;
  }
  function finish(revision: number) {
    if (release() && !res.destroyed) res.json({ revision });
  }
  function send(revision: number) {
    if (revision !== since) finish(revision);
  }
  let finished = false;
  const unsubscribe = subscribe(send);
  const timeout = setTimeout(() => finish(since), 20000);
  res.once('close', release);
  try {
    send(await latestRevision());
  } catch (error) {
    if (release()) throw error;
  }
};

const stale = { error: 'This request has changed. Refresh before continuing.' };
// A toggle cannot publish a draft, replace a review or save incomplete profile fields.
export const setMaintenance: RequestHandler = async (req, res) => {
  const { maintenance, revision } = z
    .object({
      maintenance: z.boolean(),
      revision: z.int().nonnegative()
    })
    .parse(req.body);
  const state = await load();
  if (revision !== state.approved.revision) return res.status(409).json(stale);
  if (state.approved.maintenance !== maintenance || state.window) {
    state.window = undefined;
    state.approved.maintenance = maintenance;
    state.history.unshift({
      area: 'profile',
      author: req.account.email,
      by: req.account.email,
      at: new Date().toISOString(),
      decision: maintenance ? 'Maintenance enabled' : 'Site reopened'
    });
    state.history = state.history.slice(0, 50);
    if (!(await commit(state))) return res.status(409).json(stale);
  }
  res.json(editorView(state, teamRole(req.account), req.account.email));
};

export const savePortfolio: RequestHandler = async (req, res) => {
  const role = teamRole(req.account);
  if (reviewer(role)) return res.status(403).json({ error: 'Reviewers cannot edit submissions.' });
  const site = portfolioSchema.parse(req.body);
  const state = await load();
  const current = isAdmin(role) ? state.approved : working(state, role);
  if (site.revision !== current.revision) return res.status(409).json(stale);
  // Older dashboards omit these fields when saving another section.
  if (req.body.linkedin === undefined) site.linkedin = current.linkedin;
  if (req.body.socialLinks === undefined) site.socialLinks = current.socialLinks;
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

  const next = mergeArea(state.approved, site, area);
  state.submissions = state.submissions.filter((s) => s.area !== area);
  if (!fitsPortfolio(next, state.submissions))
    return res.status(413).json({ error: 'Combined portfolio exceeds 1 MB.' });

  // Undoing every edit closes the review instead of leaving a locked, empty request.
  const reverted = previous && !isAdmin(role) && isDeepStrictEqual(next, state.approved);
  if (isAdmin(role) || reverted) {
    state.approved = next;
    state.history.unshift({
      area,
      author: req.account.email,
      by: req.account.email,
      at: new Date().toISOString(),
      decision: reverted
        ? 'Withdrawn'
        : previous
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
  if (res.locals) res.locals.submitted = true;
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
    if (final) {
      state.approved = mergeArea(state.approved, submission.proposed, submission.area);
      const remaining = state.submissions.filter((s) => s.id !== id);
      if (!fitsPortfolio(state.approved, remaining))
        return res.status(413).json({ error: 'Combined portfolio exceeds 1 MB.' });
    }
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
    if (final && target.setup && target.setup.email !== target.email)
      return res.status(409).json({ error: 'Resolve the pending email change first.' });
    const { matchedCount } = await accounts.updateOne(
      {
        owner: target.owner,
        version: target.version,
        appId: { $exists: false },
        email: target.email,
        ...(final && { 'setup.email': target.setup?.email ?? { $exists: false } }),
        'accessRequest.id': id
      },
      final
        ? roleChange(
            target.accessRequest.access,
            isAdmin(role) ? email : request.lead + ' and ' + email
          )
        : action === 'withdraw'
          ? { $unset: { accessRequest: 1 } }
          : { $set: { accessRequest: { ...target.accessRequest, ...update, id: randomUUID() } } }
    );
    if (!matchedCount) return res.status(409).json(stale);
  }
  res.json({ ok: true });
};
