import type { RequestHandler } from 'express';
import { z } from 'zod';
import { db } from '../config/database.ts';
import { digest, token } from '../utils/crypto.ts';
import { initial } from '../shared/portfolio-defaults.ts';

const codes = db.collection<{ _id: string; issuer: string; expires: Date }>('demo_codes');
export const issueDemo: RequestHandler = async (req, res) => {
  const code = token().slice(0, 24);
  await codes.insertOne({
    _id: digest(code),
    issuer: req.account.owner,
    expires: new Date(Date.now() + 900000)
  });
  res.json({ code });
};
// A single-use login only unlocks sample content. No dashboard or application session.
export const enterDemo: RequestHandler = async (req, res) => {
  const code = z.string().trim().length(24).parse(req.body?.code);
  const ticket = await codes.findOneAndDelete({ _id: digest(code), expires: { $gt: new Date() } });
  if (!ticket) return res.status(401).json({ error: 'Invalid or expired demo code.' });
  res.json({ blog: initial.blog, projects: initial.projects });
};
