import { diagnostics } from '../middleware/incidents.ts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { ping } from '../lib/mongo.ts';
import { activity } from '../models/activity.ts';
import { load, backups, maintenanceAt } from '../services/portfolio-store.ts';
import { mailtrapConfig, mailStatus } from '../services/mailtrap.ts';
import { apps } from '../models/applications.ts';
import { ObjectId } from 'mongodb';
import { inbox, visits, sections, retained } from '../models/site-tools.ts';

export const report: RequestHandler = async (req, res) => {
  const tab = req.params.tab;
  if (tab === 'activity') {
    const owned = await apps
      .find({ owner: req.account.owner }, { projection: { name: 1 } })
      .toArray();
    const names = new Map(owned.map(({ _id, name }) => [_id, name]));
    names.set('portfolio', 'Portfolio');
    const events = await activity
      .find({ ...retained(), app: { $in: [...names.keys()] } })
      .sort({ at: -1 })
      .limit(150)
      .toArray();
    return res.json(events.map((row) => ({ ...row, app: names.get(row.app) })));
  }
  if (tab === 'inbox') {
    const message = z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .optional()
      .parse(req.query.message);
    const options = { projection: { sending: 0 } };
    const rows = await inbox
      .find(retained(), options)
      .sort({ at: -1, _id: -1 })
      .limit(200)
      .toArray();
    // Notifications can refer to an older message outside the most recent 200.
    if (message && !rows.some(({ _id }) => _id.equals(message))) {
      const linked = await inbox.findOne({ _id: new ObjectId(message), ...retained() }, options);
      if (linked) rows.push(linked);
    }
    return res.json(rows);
  }
  if (tab === 'analytics')
    return res.json(
      await visits
        .aggregate([
          {
            $match: {
              ...retained(),
              day: {
                $lte: new Date().toISOString().slice(0, 10),
                $gte: new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
              }
            }
          },
          { $group: { _id: '$path', views: { $sum: '$views' }, visitors: { $sum: '$visitors' } } },
          { $sort: { views: -1 } }
        ])
        .toArray()
    );
  if (tab === 'health') {
    const start = Date.now();
    const ok = await ping().then(
      () => true,
      () => false
    );
    const config = mailtrapConfig(process.env);
    return res.json({
      diagnostics: diagnostics(),
      uptime: Math.floor(process.uptime()),
      database: ok,
      ms: Date.now() - start,
      mail: config ? (config.sandbox ? 'Sandbox' : 'Live') : 'Unconfigured',
      delivery: mailStatus
    });
  }
  // Unknown tabs should not load and clone the entire portfolio.
  if (tab !== 'schedule' && tab !== 'bin' && tab !== 'history')
    return res.status(404).json({ error: 'Report not found.' });
  const { approved, window, submissions } = await load();
  if (tab === 'schedule') {
    const now = Date.now();
    return res.json({
      revision: approved.revision,
      window: window && Date.parse(window.end) > now ? window : undefined,
      maintenance: maintenanceAt(approved.maintenance, window, now),
      entries: sections.flatMap((section) =>
        approved[section].flatMap(({ title, published, publishAt }) =>
          published && publishAt && Date.parse(publishAt) > now
            ? [{ title, section, at: publishAt }]
            : []
        )
      )
    });
  }
  if (tab === 'bin') {
    // Project only identifiers and titles. Newest version wins for each removed URL.
    const present = new Set(
      sections.flatMap((section) => approved[section].map((entry) => section + '/' + entry.slug))
    );
    const items = [];
    const cursor = backups
      .find(retained(), {
        projection: {
          at: 1,
          'site.blog.title': 1,
          'site.blog.slug': 1,
          'site.projects.title': 1,
          'site.projects.slug': 1
        }
      })
      .sort({ _id: -1 });
    for await (const { _id, site, at } of cursor) {
      for (const section of sections)
        for (const { slug, title } of site[section]) {
          const path = section + '/' + slug;
          if (present.has(path)) continue;
          present.add(path);
          items.push({ section, slug, title, at, id: _id });
        }
    }
    return res.json({ revision: approved.revision, items });
  }
  const snapshots = await backups
    .find(retained(), { projection: { at: 1 } })
    .sort({ _id: -1 })
    .toArray();
  return res.json({
    snapshots: snapshots.map(({ _id, at }) => ({ id: _id, at })),
    revision: approved.revision,
    open: submissions.map((s) => s.area)
  });
};
