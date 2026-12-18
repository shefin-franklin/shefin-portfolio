import type { RequestHandler } from 'express';
import { portfolioSchema } from '../portfolio-schema.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { areas, mergeArea, type ReviewData } from '../workflow.ts';

import {
  load,
  loadPublished,
  commit,
  subscribe,
  latestRevision
} from '../services/portfolio-store.ts';
import { editorView, fitsPortfolio } from '../services/portfolio-workflow.ts';

export const readPortfolio: RequestHandler = async (_req, res) => {
  res.json(editorView(await load()));
};
export const publishedPortfolio: RequestHandler = async (req, res) => {
  const site = await loadPublished();
  if (site.maintenance) {
    res.set('Retry-After', '60');
    return res.status(503).json({ maintenance: true, revision: site.revision });
  }
  // Scope responses only after removing drafts and future entries. Keep the
  // full endpoint for sitemap generation and existing clients.
  const { view, slug } = req.query;
  if (view === 'home') {
    site.blog = site.blog.slice(0, 3);
    site.projects = site.projects.slice(0, 3);
  } else if (view === 'blog' || view === 'projects') {
    site[view === 'blog' ? 'projects' : 'blog'] = [];
    if (typeof slug === 'string') {
      const items = site[view];
      const index = items.findIndex((item) => item.slug === slug);
      const entry = items[index];
      // Detail pages use only the title and slug of the following entry.
      site[view] = entry ? [entry] : [];
      if (entry && items.length > 1)
        site[view].push({ ...items[(index + 1) % items.length], content: '' });
    }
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
  res.json(editorView(state));
};

export const savePortfolio: RequestHandler = async (req, res) => {
  const site = portfolioSchema.parse(req.body);
  const state = await load();
  const current = state.approved;
  if (site.revision !== current.revision) return res.status(409).json(stale);
  // Older dashboards omit these fields when saving another section.
  if (req.body.linkedin === undefined) site.linkedin = current.linkedin;
  if (req.body.socialLinks === undefined) site.socialLinks = current.socialLinks;
  const changed = areas.filter(
    (area) => !isDeepStrictEqual(mergeArea(current, site, area), current)
  );
  if (!changed.length) return res.json(editorView(state));
  if (changed.length !== 1)
    return res.status(400).json({ error: 'Save changes to one section at a time.' });
  const area = changed[0];
  const previous = state.submissions.find((s) => s.area === area);
  if (previous && req.body.supersede !== previous.id)
    return res
      .status(409)
      .json({ error: 'This section has an earlier submission. Refresh before replacing it.' });
  state.approved = mergeArea(current, site, area);
  state.submissions = state.submissions.filter((s) => s.area !== area);
  if (!fitsPortfolio(state.approved, state.submissions))
    return res.status(413).json({ error: 'Combined portfolio exceeds 1 MB.' });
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
  res.json(editorView(state));
};

// Compatibility for unpublished content left over from the former review queue.
// Role requests are never read or applied here.
export const reviews: RequestHandler = async (_req, res) => {
  const { approved, submissions, history } = await load();
  res.json({ approved, submissions, history } satisfies ReviewData);
};

export const decide: RequestHandler = async (req, res) => {
  const { id, action, revision } = z
    .object({
      id: z.uuid(),
      action: z.enum(['approve', 'withdraw']),
      revision: z.int().nonnegative()
    })
    .parse(req.body);
  const state = await load();
  const submission = state.submissions.find((s) => s.id === id);
  if (!submission || state.approved.revision !== revision) return res.status(409).json(stale);
  state.submissions = state.submissions.filter((s) => s.id !== id);
  if (action === 'approve') {
    state.approved = mergeArea(state.approved, submission.proposed, submission.area);
    if (!fitsPortfolio(state.approved, state.submissions))
      return res.status(413).json({ error: 'Combined portfolio exceeds 1 MB.' });
  }
  state.history.unshift({
    area: submission.area,
    author: submission.author,
    by: req.account.email,
    at: new Date().toISOString(),
    decision: action === 'approve' ? 'Applied' : 'Discarded'
  });
  state.history = state.history.slice(0, 50);
  if (!(await commit(state))) return res.status(409).json(stale);
  res.json({ ok: true });
};
