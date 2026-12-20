import { accounts, accessSettings, db } from '../config/database.ts';
import { initial } from '../portfolio-defaults.ts';
import type { DashboardReport } from '../shared/dashboard.ts';
import { collection, maintenanceAt } from './portfolio-store.ts';

type Entry = { published: boolean; publishAt?: string };
type Summary = {
  maintenance: boolean;
  window?: { start: string; end: string };
  blog: Entry[];
  projects: Entry[];
  submissions?: { id: string }[];
};

function publicationCounts(entries: Entry[], now: number) {
  let drafts = 0;
  let scheduled = 0;
  for (const item of entries) {
    if (!item.published) drafts++;
    else if (item.publishAt && Date.parse(item.publishAt) > now) scheduled++;
  }
  return { published: entries.length - drafts - scheduled, drafts, scheduled };
}

// Visit buckets are UTC calendar dates. Keep days with no visits on the chart
// and use the same seven days for the ranking, including today.
async function traffic(now: number) {
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(now - (6 - index) * 86400000).toISOString().slice(0, 10)
  );
  type Total = { _id: string; views: number };
  const [result] = await db
    .collection('visits')
    .aggregate<{ daily: Total[]; top: Total[] }>([
      { $match: { day: { $gte: days[0], $lte: days[6] }, expires: { $gt: new Date(now) } } },
      {
        $facet: {
          daily: [{ $group: { _id: '$day', views: { $sum: '$views' } } }],
          top: [
            { $group: { _id: '$path', views: { $sum: '$views' } } },
            { $sort: { views: -1, _id: 1 } },
            { $limit: 5 }
          ]
        }
      }
    ])
    .toArray();
  const views = new Map(result.daily.map(({ _id, views }) => [_id, views]));
  return {
    daily: days.map((day) => ({ day, views: views.get(day) ?? 0 })),
    top: result.top.map(({ _id, views }) => ({ path: _id, views }))
  };
}

export async function dashboardReport(): Promise<DashboardReport> {
  const now = Date.now();
  const inbox = db.collection('inbox');
  const retained = { expires: { $gt: new Date(now) } };
  // The overview needs status flags, never draft bodies, account details or email text.
  const [document, total, settings, unread, recent, visits] = await Promise.all([
    collection.findOne<Summary>(
      { _id: 'site' },
      {
        projection: {
          maintenance: 1,
          window: 1,
          'submissions.id': 1,
          'blog.published': 1,
          'blog.publishAt': 1,
          'projects.published': 1,
          'projects.publishAt': 1
        }
      }
    ),
    accounts.countDocuments({ appId: { $exists: false } }),
    accessSettings.findOne({ _id: 'portfolio' }),
    inbox.countDocuments({ ...retained, status: 'New' }),
    inbox
      .find<{ _id: import('mongodb').ObjectId; at: Date; name: string; status: 'New' | 'Read' }>(
        { ...retained, status: { $in: ['New', 'Read'] } },
        { projection: { name: 1, at: 1, status: 1 } }
      )
      .sort({ at: -1, _id: -1 })
      .limit(3)
      .toArray(),
    traffic(now)
  ]);
  const site: Summary = document ?? initial;
  return {
    maintenance: maintenanceAt(site.maintenance, site.window, now),
    reviews: site.submissions?.length ?? 0,
    blog: publicationCounts(site.blog, now),
    projects: publicationCounts(site.projects, now),
    accounts: total,
    inviteOnly: !!settings?.inviteOnly,
    unread,
    recent: recent.map(({ _id, at, name, status }) => ({
      id: _id.toHexString(),
      at: at.toISOString(),
      name,
      status
    })),
    ...visits
  };
}
