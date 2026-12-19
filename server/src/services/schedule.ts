import {
  checkpoint,
  load,
  commit,
  collection,
  observeSchedule,
  type State
} from './portfolio-store.ts';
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

const report = () => console.error('Scheduling check failed');
// Arm one timer per process, even if many articles publish together. The periodic
// check also covers writes from other instances and temporary database failures.
export function startScheduler() {
  let revision = -1;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const advanceNow = () => {
    if (stopped) return;
    // A second deadline may arrive while the previous commit is being logged.
    if (running) void running.then(advanceNow, report);
    else void tick().catch(report);
  };
  function arm({ approved, window }: State) {
    if (stopped || approved.revision < revision) return;
    revision = approved.revision;
    clearTimeout(timer);
    let next = window ? Date.parse(approved.maintenance ? window.end : window.start) : Infinity;
    for (const entry of [...approved.blog, ...approved.projects]) {
      if (entry.published && entry.publishAt) next = Math.min(next, Date.parse(entry.publishAt));
    }
    if (!Number.isFinite(next)) return;
    const delay = next - Date.now();
    // Re-read distant dates instead of overflowing Node's timer range.
    timer =
      delay > 86400000
        ? setTimeout(refresh, 86400000)
        : setTimeout(advanceNow, Math.max(1, delay + 1));
    timer.unref();
  }
  function refresh() {
    void load().then(arm).catch(report);
  }
  const unsubscribe = observeSchedule(arm);
  refresh();
  // Retry a failed check the next hour. Idempotent across server replicas.
  let nextBackup = 0;
  let backingUp = false;
  async function backup() {
    if (backingUp || Date.now() < nextBackup) return;
    backingUp = true;
    try {
      await checkpoint();
      nextBackup = new Date().setUTCHours(24, 0, 0, 0);
    } catch {
      console.error('Portfolio backup verification failed');
    } finally {
      backingUp = false;
    }
  }
  void backup();
  const daily = setInterval(backup, 3600000).unref();
  const fallback = setInterval(advanceNow, 5000).unref();
  return () => {
    stopped = true;
    unsubscribe();
    clearTimeout(timer);
    clearInterval(daily);
    clearInterval(fallback);
  };
}
