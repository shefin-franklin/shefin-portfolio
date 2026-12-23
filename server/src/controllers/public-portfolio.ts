import { isGradeProject } from '../shared/grade-project.ts';
import { publicPage } from '../shared/public-page.ts';
import { isBioProject } from '../shared/bio-project.ts';
import { isShortener } from '../shared/shortener-project.ts';
import { isQrProject } from '../shared/qr-project.ts';
import { pagePath } from '../shared/page-head.ts';
import { discovery } from '../shared/discovery.ts';
import type { RequestHandler } from 'express';
import {
  latestRevision,
  readPublicResponse,
  publicViews,
  subscribe
} from '../services/portfolio-store.ts';

/** Serve public data for Next.js, crawlers and older API clients. */
export const publishedPortfolio: RequestHandler = async (req, res) => {
  const { view, slug } = req.query;
  const { site, modified } = await readPublicResponse(
    view === 'gradescope' || view === 'qr' || view === 'shortener' || view === 'bio'
      ? 'projects'
      : view === 'blog' || view === 'projects'
        ? view
        : undefined
  );
  if (site.maintenance) {
    res.locals.maintenance = true;
    res.set('Retry-After', '60');
    return res.status(503).json({ maintenance: true, revision: site.revision });
  }
  // Scope responses only after removing drafts and future entries. Keep the
  // full endpoint for existing clients.
  if (view === 'discovery') return res.json(discovery(site, modified));
  // Each tool needs the published project link, never the article bodies.
  if (view === 'gradescope' || view === 'qr' || view === 'shortener' || view === 'bio') {
    const project = site.projects.find(
      view === 'gradescope'
        ? isGradeProject
        : view === 'bio'
          ? isBioProject
          : view === 'qr'
            ? isQrProject
            : isShortener
    );
    return res.json({ ...site, projects: project ? [{ ...project, content: '' }] : [] });
  }
  if (view === 'home') {
    site.blog = site.blog.slice(0, 3);
    site.projects = site.projects.slice(0, 3);
  } else if (view === 'blog' || view === 'projects') {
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
  // Send only the requested public page's timestamp, never the stored map.
  if (view === 'home' || view === 'blog' || view === 'projects') {
    const entry = view !== 'home' && typeof slug === 'string' ? site[view][0]?.slug : undefined;
    if (!slug || entry) {
      const stamp = modified?.[pagePath(view, entry)];
      if (stamp) res.set('X-Page-Modified', stamp);
      // Listings only need cards. Use the live-update projection so HTML and
      // subsequent edits agree without transferring every article to Next.
      if (req.query.format === 'page' && slug === undefined)
        return res.json(publicPage(site, view, undefined, stamp));
    }
  }
  res.json(site);
};

/**
 * Subscribe before checking MongoDB to close the gap between the initial render
 * and connection. Unscoped requests retain the revision-only editor protocol.
 * A timeout is a heartbeat, so idle pages never download duplicate content.
 */
export const watchPortfolio: RequestHandler = async (req, res, next) => {
  const { view, slug } = req.query;
  const since =
    typeof req.query.since === 'string' && /^\d+$/.test(req.query.since)
      ? Number(req.query.since)
      : NaN;
  if (!Number.isSafeInteger(since) || since < 0)
    return res.status(400).json({ error: 'Invalid revision.' });
  if (view !== undefined && view !== 'home' && view !== 'blog' && view !== 'projects')
    return res.status(400).json({ error: 'Invalid portfolio view.' });
  if (
    slug !== undefined &&
    (!view ||
      view === 'home' ||
      typeof slug !== 'string' ||
      slug.length > 100 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
  )
    return res.status(400).json({ error: 'Invalid entry address.' });

  let finished = false;
  // Commit, timeout, disconnect and the first read can race. Only one wins.
  function release() {
    if (finished) return false;
    finished = true;
    unsubscribe();
    clearTimeout(timeout);
    return true;
  }
  // Editor clients receive a number only. Their working copies may contain private drafts.
  const send = (revision: number, views?: ReturnType<typeof publicViews>) => {
    if (revision === since || !release() || res.destroyed) return;
    if (!view) {
      res.json({ revision });
      return;
    }
    // A later write can overtake a remote probe. Always pair data with its own revision.
    void (views ?? publicViews())(view, slug)
      .then((page) => {
        if (!res.destroyed) res.json({ revision: page.revision, page });
      })
      .catch(next);
  };
  const unsubscribe = subscribe(send);
  const timeout = setTimeout(() => {
    if (release() && !res.destroyed) res.json({ revision: since });
  }, 20000);
  res.once('close', release);
  try {
    send(await latestRevision());
  } catch (error) {
    if (release()) throw error;
  }
};
