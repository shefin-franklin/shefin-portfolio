import { records, state } from '../models/records.ts';
import type { schemas } from '../schemas/state.ts';
import type { z } from 'zod';
export async function overview(owner: string) {
  const [products, users, board] = await Promise.all([
    records.products.countDocuments({ owner }),
    records.users.countDocuments({ owner }),
    state.findOne<{ value: z.infer<typeof schemas.kanban> }>(
      { _id: owner + ':kanban' },
      { projection: { 'value.columns': 1 } }
    )
  ]);
  const columns = board?.value.columns;
  return {
    products,
    users,
    openTasks: columns ? columns.backlog.length + columns.inProgress.length : 0,
    completedTasks: columns?.done.length ?? 0
  };
}
