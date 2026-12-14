import { initial } from '../portfolio-defaults.ts';
import type { RequestHandler } from 'express';
import { MongoServerError } from 'mongodb';
import { db } from '../config/database.ts';
import { portfolioSchema, type Portfolio } from '../portfolio-schema.ts';

const collection = db.collection<Portfolio & { _id: string }>('portfolio');
async function read(): Promise<Portfolio> {
  return (await collection.findOne({ _id: 'site' }, { projection: { _id: 0 } })) ?? initial;
}
export const readPortfolio: RequestHandler = async (_req, res) => {
  res.json(await read());
};
export const publishedPortfolio: RequestHandler = async (_req, res) => {
  const site = await read();
  res.json({
    ...site,
    projects: site.projects.filter((item) => item.published),
    blog: site.blog.filter((item) => item.published)
  });
};
// Long polling works through the frontend proxy without streaming support.
// Notify local readers on commit and check for writes from other API instances.
const waiting = new Set<(revision: number) => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function notify(revision: number) {
  for (const send of waiting) send(revision);
}
async function latestRevision() {
  const site = await collection.findOne({ _id: 'site' }, { projection: { revision: 1 } });
  return site?.revision ?? initial.revision;
}
export const watchPortfolio: RequestHandler = async (req, res) => {
  const since = Number(req.query.since);
  if (!Number.isSafeInteger(since) || since < 0)
    return res.status(400).json({ error: 'Invalid revision.' });
  function finish(revision: number) {
    if (!waiting.delete(send)) return;
    clearTimeout(timeout);
    if (!waiting.size) {
      clearInterval(timer);
      timer = undefined;
    }
    if (!res.destroyed) res.json({ revision });
  }
  function send(revision: number) {
    if (revision !== since) finish(revision);
  }
  const timeout = setTimeout(() => finish(since), 20000);
  res.once('close', () => finish(since));
  waiting.add(send);
  timer ??= setInterval(() => {
    latestRevision()
      .then(notify)
      .catch(() => {
        // Allow outstanding requests to time out and reconnect.
      });
  }, 5000);
  try {
    send(await latestRevision());
  } catch {
    finish(since);
  }
};

export const savePortfolio: RequestHandler = async (req, res) => {
  const result = portfolioSchema.safeParse(req.body);
  if (!result.success) {
    const issue = result.error.issues[0];
    return res.status(400).json({ error: issue.path.join('.') + ' — ' + issue.message });
  }
  const { revision, ...content } = result.data;
  const saved = { ...content, revision: revision + 1 };
  // Match the loaded revision so a stale editor cannot overwrite another save.
  try {
    const write = await collection.replaceOne({ _id: 'site', revision }, saved, {
      upsert: revision === 0
    });
    if (write.matchedCount || write.upsertedCount) {
      notify(saved.revision);
      return res.json(saved);
    }
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
  }
  res.status(409).json({
    error: 'The portfolio changed in another session. Copy your changes and reload before editing.'
  });
};
