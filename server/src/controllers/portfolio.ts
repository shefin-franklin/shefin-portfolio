import type { RequestHandler } from 'express';
import { modelConfig } from '../services/support.ts';
import { supportSchema, christmasSchema, portfolioSchema } from '../shared/portfolio-schema.ts';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { areas, mergeArea, type ReviewData } from '../shared/workflow.ts';

import { load, commit } from '../services/portfolio-store.ts';
import { editorView, fitsPortfolio } from '../services/portfolio-workflow.ts';

/** This controller handles private editing. Public reads live in public-portfolio.ts. */
export const readPortfolio: RequestHandler = async (_req, res) => {
  res.json({ ...editorView(await load()), supportModel: modelConfig()?.model ?? null });
};
const stale = { error: 'This request has changed. Refresh before continuing.' };
// Settings have their own write path so a stale profile or a backup cannot turn AI on.
export const setSupport: RequestHandler = async (req, res) => {
  const { revision, support } = z
    .strictObject({ revision: z.int().nonnegative(), support: supportSchema })
    .parse(req.body);
  const state = await load();
  if (revision !== state.approved.revision) return res.status(409).json(stale);
  if (support.ai && (!support.enabled || !modelConfig()))
    return res
      .status(400)
      .json({ error: 'Enable support and configure a model server before turning on AI.' });
  if (!isDeepStrictEqual(state.approved.support, support)) {
    state.approved.support = support;
    if (!(await commit(state))) return res.status(409).json(stale);
  }
  res.json(editorView(state));
};

// Change only decoration settings. The same revision check and notification path
// used by the editor protect concurrent saves and wake already-open pages.
export const setChristmas: RequestHandler = async (req, res) => {
  const { christmas, revision } = z
    .strictObject({ christmas: christmasSchema, revision: z.int().nonnegative() })
    .parse(req.body);
  const state = await load();
  if (revision !== state.approved.revision) return res.status(409).json(stale);
  if (!isDeepStrictEqual(christmas, state.approved.christmas)) {
    state.approved.christmas = christmas;
    if (!(await commit(state))) return res.status(409).json(stale);
  }
  res.json(editorView(state));
};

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

/** Accept a single changed section against the revision the editor originally loaded. */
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

/** Resolve a legacy submission without bypassing the portfolio revision check. */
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
