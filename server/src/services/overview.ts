import { records, state } from '../models/records.ts';
import type { schemas } from '../schemas/state.ts';
import type { z } from 'zod';
import { inbox, retained } from '../models/site-tools.ts';
import { initial } from '../shared/portfolio-defaults.ts';
import type { PublicationCounts, WorkspaceOverview } from '../shared/overview.ts';
import { collection, maintenanceAt } from './portfolio-store.ts';

function counts(entries: { published: boolean; publishAt?: string }[], now: number) {
  const totals: PublicationCounts = { live: 0, drafts: 0, scheduled: 0 };
  for (const entry of entries) {
    if (!entry.published) totals.drafts++;
    else if (entry.publishAt && Date.parse(entry.publishAt) > now) totals.scheduled++;
    else totals.live++;
  }
  return totals;
}

// Keep article bodies, cover images and private contact details out of the dashboard query.
async function portfolioSummary() {
  const [stored, unread] = await Promise.all([
    collection.findOne(
      { _id: 'site' },
      {
        projection: {
          'blog.published': 1,
          'blog.publishAt': 1,
          'projects.published': 1,
          'projects.publishAt': 1,
          maintenance: 1,
          window: 1
        }
      }
    ),
    inbox.countDocuments({ ...retained(), status: 'New' })
  ]);
  const site = stored ?? initial;
  const now = Date.now();
  return {
    blog: counts(site.blog, now),
    projects: counts(site.projects, now),
    unread,
    maintenance: maintenanceAt(site.maintenance, stored?.window, now)
  };
}

export async function overview(
  owner: string,
  includePortfolio: boolean
): Promise<WorkspaceOverview> {
  const [products, users, board, portfolio] = await Promise.all([
    records.products.countDocuments({ owner }),
    records.users.countDocuments({ owner }),
    state.findOne<{ value: z.infer<typeof schemas.kanban> }>(
      { _id: owner + ':kanban' },
      { projection: { 'value.columns': 1 } }
    ),
    includePortfolio ? portfolioSummary() : undefined
  ]);
  const columns = board?.value.columns;
  return {
    ...(portfolio && { portfolio }),
    products,
    users,
    openTasks: columns ? columns.backlog.length + columns.inProgress.length : 0,
    completedTasks: columns?.done.length ?? 0
  };
}
