import type { RequestHandler } from 'express';
import { z } from 'zod';
import { apps } from '../models/applications.ts';

export const resolveApplication: RequestHandler = async (req, res, next) => {
  const result = z.uuid().safeParse(req.params.appId);
  if (!result.success) return res.status(404).json({ error: 'Application not found.' });
  const app = await apps.findOne({ _id: result.data });
  if (!app) return res.status(404).json({ error: 'Application not found.' });
  res.locals.appOwner = app.owner;
  req.application = { id: result.data, name: app.name };
  next();
};

// Preserve the original portfolio keys. New scopes include both the authenticated
// owner and a server-generated application ID, never an owner supplied by the client.
export const selectApplication: RequestHandler = async (req, res, next) => {
  const id = req.get('X-Application-Id') ?? 'portfolio';
  const owner = req.account.owner;
  if (id === 'portfolio') {
    req.dataOwner = owner;
  } else {
    const app = z.uuid().safeParse(id).success ? await apps.findOne({ _id: id, owner }) : null;
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    res.locals.appOwner = app.owner;
    req.application = { id, name: app.name };
    req.dataOwner = owner + ':app:' + id;
  }
  next();
};
