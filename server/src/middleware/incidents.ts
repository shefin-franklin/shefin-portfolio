import type { RequestHandler } from 'express';

type Incident = {
  at: string;
  requestId: string;
  status: number;
  route: string;
  code: string;
};

// A local snapshot remains useful when database logging itself fails. Store
// only route templates and controlled codes, never URLs, user data or errors.
const recent: Incident[] = [];
let limited = 0;
let failures = 0;
export function diagnostics() {
  return { limited, failures, recent: recent.slice(0, 10) };
}

export const observeFailures: RequestHandler = (req, res, next) => {
  res.once('finish', () => {
    const status = res.statusCode;
    if (status === 429) {
      limited++;
      return;
    }
    if (status < 500 || res.locals.maintenance) return;
    failures++;
    const template = req.route?.path;
    recent.unshift({
      at: new Date().toISOString(),
      requestId: res.get('X-Request-Id')!,
      status,
      route: req.method + ' ' + (typeof template === 'string' ? template : 'middleware'),
      code: res.locals.incidentCode ?? 'SERVICE_FAILURE'
    });
    if (recent.length > 10) recent.pop();
  });
  next();
};
