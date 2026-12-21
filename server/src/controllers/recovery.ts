import type { RequestHandler } from 'express';
import { z } from 'zod';
import { load, commit, backups, maintenanceAt } from '../services/portfolio-store.ts';
import { fitsPortfolio } from '../services/portfolio-workflow.ts';
import { portfolioSchema } from '../shared/portfolio-schema.ts';
import { sections, retained } from '../models/site-tools.ts';

export const schedule: RequestHandler = async (req, res) => {
  const { revision, window } = z
    .object({
      revision: z.int(),
      window: z
        .object({ start: z.iso.datetime({ precision: 3 }), end: z.iso.datetime({ precision: 3 }) })
        .nullable()
    })
    .parse(req.body);
  const state = await load();
  if (revision !== state.approved.revision)
    return res.status(409).json({ error: 'Refresh before changing this schedule.' });
  if (
    window &&
    (Date.parse(window.start) <= Date.now() ||
      window.end <= window.start ||
      maintenanceAt(state.approved.maintenance, state.window))
  )
    return res
      .status(400)
      .json({ error: 'Choose a future start and a later end while the site is live.' });
  if (!window && !state.window) return res.json({ ok: true });
  // A replacement window always begins in the future. Clear any expired window's stored flag.
  state.approved.maintenance = false;
  state.window = window ?? undefined;
  if (!(await commit(state))) return res.status(409).json({ error: 'Refresh before scheduling.' });
  res.json({ ok: true });
};
export const snapshot: RequestHandler = async (req, res) => {
  const id = z.coerce.number().int().nonnegative().parse(req.params.id);
  const saved = await backups.findOne({ _id: id, ...retained() });
  if (!saved) return res.status(404).json({ error: 'Snapshot expired.' });
  const parsed = portfolioSchema.safeParse(saved.site);
  if (!parsed.success || parsed.data.revision !== id) throw new Error('Invalid stored snapshot');
  const old = parsed.data;
  const state = await load();
  if (req.method !== 'POST') {
    const deleted = sections.flatMap((section) =>
      old[section]
        .filter((e) => !state.approved[section].some((v) => v.slug === e.slug))
        .map((e) => section + '/' + e.slug)
    );
    return res.json({ site: old, deleted });
  }
  const { revision, section, slug } = z
    .object({
      revision: z.int(),
      section: z.enum(sections).optional(),
      slug: z.string().max(100).optional()
    })
    .parse(req.body);
  if ((section === undefined) !== (slug === undefined))
    return res.status(400).json({ error: 'Provide both section and slug for an entry restore.' });
  if (
    revision !== state.approved.revision ||
    state.submissions.some((s) => !section || s.area === section)
  )
    return res
      .status(409)
      .json({ error: 'Refresh and resolve any earlier submissions before restoring.' });
  if (id === revision)
    return res.status(409).json({ error: 'This backup is already the current version.' });
  if (section) {
    const entry = old[section].find((e) => e.slug === slug);
    if (!entry) return res.status(404).json({ error: 'Version not found.' });
    // Always restore a single entry as a draft, even if the original was live.
    delete entry.publishAt;
    const entries = state.approved[section];
    const current = entries.findIndex((e) => e.slug === slug);
    // Restoring text should not reorder the rest of the homepage.
    entries.splice(current < 0 ? old[section].indexOf(entry) : current, current < 0 ? 0 : 1, {
      ...entry,
      published: false
    });
  } else
    state.approved = {
      ...old,
      revision,
      maintenance: state.approved.maintenance,
      christmas: state.approved.christmas
    };
  if (
    !portfolioSchema.safeParse(state.approved).success ||
    !fitsPortfolio(state.approved, state.submissions)
  )
    return res.status(409).json({ error: 'Restore would exceed the portfolio limits.' });
  state.history.unshift({
    author: req.account.email,
    by: req.account.email,
    area: section ?? 'profile',
    at: new Date().toISOString(),
    decision: 'Restored version ' + id + (slug ? ' · ' + slug : '')
  });
  state.history = state.history.slice(0, 50);
  if (!(await commit(state))) return res.status(409).json({ error: 'Refresh before restoring.' });
  res.json({ ok: true });
};
