import type { RequestHandler, Request } from 'express';
import { digest } from '../utils/crypto.ts';
// The client echoes a non-secret account identifier to catch tab switches.
// Authorization always comes from requireAccount, never the submitted identifier.
export function member(req: Request) {
  return digest('qr:' + req.account.owner);
}
export const toolSession: RequestHandler = (req, res) => {
  res.json({
    id: member(req),
    name: req.account.name,
    ...(req.account.personal?.photo && { photo: req.account.personal.photo })
  });
};
