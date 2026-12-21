import { signal } from '../services/live.ts';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { expiry } from '../services/activity.ts';
import { loadPublished } from '../services/portfolio-store.ts';
import { visits } from '../models/site-tools.ts';

// Count every visit, but coalesce invalidations under sustained traffic.
let nextSignal = 0;
let queued: ReturnType<typeof setTimeout> | undefined;
function announceVisits() {
  if (queued) return;
  const delay = nextSignal - Date.now();
  if (delay <= 0) {
    nextSignal = Date.now() + 200;
    void signal('analytics');
  } else {
    queued = setTimeout(() => {
      queued = undefined;
      announceVisits();
    }, delay).unref();
  }
}
export const track: RequestHandler = async (req, res) => {
  const { path, first } = z
    .object({
      path: z.string().regex(/^\/(?:(blog|projects)(\/[a-z0-9-]{1,100})?)?$/),
      first: z.boolean()
    })
    .parse(req.body);
  if (
    req.get('dnt') === '1' ||
    req.get('sec-gpc') === '1' ||
    /bot|crawler|spider/i.test(req.get('user-agent') ?? '')
  )
    return res.sendStatus(204);
  const [, section, slug] = path.split('/');
  if (
    slug &&
    (section === 'blog' || section === 'projects') &&
    !(await loadPublished(section))[section].some((v) => v.slug === slug)
  )
    return res.sendStatus(204);
  const day = new Date().toISOString().slice(0, 10);
  await visits.updateOne(
    { _id: day + path },
    {
      $setOnInsert: { day, path, expires: expiry(90) },
      $inc: { views: 1, visitors: first ? 1 : 0 }
    },
    { upsert: true }
  );
  announceVisits();
  res.sendStatus(204);
};
