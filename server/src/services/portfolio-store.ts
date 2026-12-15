import { MongoServerError } from 'mongodb';
import { db } from '../config/database.ts';
import { initial } from '../portfolio-defaults.ts';
import { portfolioSchema, type Portfolio } from '../portfolio-schema.ts';
import type { ReviewData, Submission } from '../workflow.ts';

type Stored = Portfolio & {
  _id: string;
  submissions?: Submission[];
  history?: ReviewData['history'];
};
const collection = db.collection<Stored>('portfolio');
export async function load() {
  const doc = await collection.findOne({ _id: 'site' });
  return {
    approved: portfolioSchema.parse(doc ?? initial),
    submissions: (doc?.submissions ?? []).map((submission) => ({
      ...submission,
      proposed: portfolioSchema.parse(submission.proposed)
    })),
    history: doc?.history ?? []
  };
}

export async function loadPublished() {
  const live = await collection.findOne(
    { _id: 'site' },
    { projection: { submissions: 0, history: 0 } }
  );
  const site = portfolioSchema.parse(live ?? initial);
  return {
    ...site,
    projects: site.projects.filter((item) => item.published),
    blog: site.blog.filter((item) => item.published)
  };
}

// Long polling works through the frontend proxy without streaming support.
// Notify local readers on commit and check for writes from other API instances.
const waiting = new Set<(revision: number) => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function notify(revision: number) {
  for (const send of waiting) send(revision);
}
export async function latestRevision() {
  const site = await collection.findOne({ _id: 'site' }, { projection: { revision: 1 } });
  return site?.revision ?? initial.revision;
}

export type State = Awaited<ReturnType<typeof load>>;
// Only the writer that still owns this revision may publish and wake readers.
export async function commit(state: State) {
  const { revision } = state.approved;

  try {
    const write = await collection.replaceOne(
      { _id: 'site', revision },
      {
        ...state.approved,
        revision: revision + 1,
        submissions: state.submissions,
        history: state.history
      },
      { upsert: revision === 0 }
    );
    if (write.matchedCount || write.upsertedCount) {
      state.approved.revision = revision + 1;
      notify(state.approved.revision);
      return true;
    }
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
  }
  return false;
}

// One poller serves all open connections on this process.
export function subscribe(send: (revision: number) => void) {
  waiting.add(send);
  timer ??= setInterval(() => {
    latestRevision()
      .then(notify)
      .catch(() => {
        // Allow outstanding requests to time out and reconnect.
      });
  }, 5000);

  return () => {
    waiting.delete(send);
    if (!waiting.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
