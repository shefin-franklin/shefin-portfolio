import type { RequestHandler } from 'express';
import { overview } from '../services/overview.ts';
export const readOverview: RequestHandler = async (req, res) => {
  res.json(await overview(req.dataOwner, !req.application));
};
