import { activity } from '../models/activity.ts';
import { signal } from './live.ts';

export const expiry = (days: number) => new Date(Date.now() + days * 86400000);
export function record(
  actor: string,
  event: string,
  status = 200,
  target?: string,
  app = 'portfolio',
  request?: string,
  appOwner?: string
) {
  return activity
    .insertOne({ at: new Date(), actor, event, status, target, app, request, expires: expiry(90) })
    .then(() => {
      if (appOwner && app !== 'portfolio' && !event.startsWith('GET '))
        void signal('appActivity', appOwner);
      if (app === 'portfolio') {
        if (!event.startsWith('GET ')) void signal('activity');
        if (
          status >= 500 ||
          /reviews|portfolio|Published|Maintenance|tools\/(schedule|history)/.test(event)
        )
          void signal('notices');
      }
    })
    .catch(() => console.error('Activity log unavailable'));
}
