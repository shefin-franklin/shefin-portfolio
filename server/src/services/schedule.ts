import { load, commit, collection } from './portfolio-store.ts';
import { record } from './activity.ts';

export function due(now = new Date()) {
  const time = now.toISOString();
  return {
    $or: [
      { 'window.start': { $lte: time }, maintenance: false },
      { 'window.end': { $lte: time } },
      ...['blog', 'projects'].map((area) => ({
        [area]: { $elemMatch: { published: true, publishAt: { $lte: time } } }
      }))
    ]
  };
}
let running: Promise<void> | undefined;
// Concurrent processes can race safely because commit checks the document revision.
async function advance() {
  if (!(await collection.findOne({ _id: 'site', ...due() }, { projection: { revision: 1 } })))
    return;
  const state = await load();
  const now = new Date().toISOString();
  const actions: string[] = [];
  if (state.window && state.window.end <= now) {
    state.window = undefined;
    state.approved.maintenance = false;
    actions.push('Maintenance ended');
  } else if (state.window && state.window.start <= now && !state.approved.maintenance) {
    state.approved.maintenance = true;
    actions.push('Maintenance started');
  }
  for (const area of ['blog', 'projects'] as const) {
    for (const entry of state.approved[area]) {
      if (entry.published && entry.publishAt && entry.publishAt <= now) {
        delete entry.publishAt;
        actions.push('Published /' + area + '/' + entry.slug);
      }
    }
  }
  if (actions.length && (await commit(state)))
    await record('Scheduler', actions.join(', ').slice(0, 250));
}
export function tick() {
  return (running ??= advance().finally(() => {
    running = undefined;
  }));
}
