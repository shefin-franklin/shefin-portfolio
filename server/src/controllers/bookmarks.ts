import type { RequestHandler } from 'express';
import { z } from 'zod';
import { accounts } from '../models/account.ts';
import { member } from '../services/tool-session.ts';
import { signal } from '../services/live.ts';
import { readPublicResponse } from '../services/portfolio-store.ts';
import { bookmarkLimit, isEntryPath } from '../shared/bookmarks.ts';

const path = z.string().refine(isEntryPath);
const identity = z.string().regex(/^[a-f0-9]{64}$/);
const change = z.union([
  z.strictObject({ member: identity, path, saved: z.boolean() }),
  z.strictObject({ member: identity, clear: z.array(path).min(1).max(bookmarkLimit) })
]);

/** Use the authenticated account, even if the browser switched users in another tab. */
export const updateBookmarks: RequestHandler = async (req, res) => {
  if (req.application) return res.sendStatus(404);
  const input = change.parse(req.body);
  if (input.member !== member(req))
    return res.status(409).json({ error: 'Account changed. Refresh and try again.' });

  const { _id, version, owner } = req.account;
  const account = { _id, version, owner, suspended: { $ne: true } };
  const adding = 'saved' in input && input.saved;
  if (adding) {
    const section = input.path.startsWith('/blog/') ? 'blog' : 'projects';
    const { site } = await readPublicResponse(section);
    if (
      site.maintenance ||
      !site[section].some(({ slug }) => input.path === '/' + section + '/' + slug)
    )
      return res.status(404).json({ error: 'This entry is no longer available.' });
  }

  // The limit, duplicate check and edit must be atomic across devices. Clearing
  // only removes the items the user saw, preserving other concurrent additions.
  const result = adding
    ? await accounts.updateOne(
        {
          ...account,
          $or: [
            { bookmarks: input.path },
            { ['bookmarks.' + (bookmarkLimit - 1)]: { $exists: false } }
          ]
        },
        { $addToSet: { bookmarks: input.path } }
      )
    : await accounts.updateOne(account, {
        $pull: { bookmarks: { $in: 'clear' in input ? input.clear : [input.path] } }
      });
  if (!result.matchedCount) {
    if (adding && (req.account.bookmarks?.length ?? 0) >= bookmarkLimit)
      return res.status(409).json({ error: 'Your saved list is full. Remove an item first.' });
    return res.status(409).json({ error: 'Your account changed. Refresh and try again.' });
  }
  if (result.modifiedCount) void signal('bookmarks', owner);
  res.json({ ok: true });
};
