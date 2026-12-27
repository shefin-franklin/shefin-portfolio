import { createHmac } from 'node:crypto';
import { mailtrapConfig, sendAccountMail } from './mailtrap.ts';
import type { FormRecord } from '../models/forms.ts';
import { root, type Entry } from '../shared/forms.ts';

// Only deployment-approved HTTPS receivers can be contacted. No respondent data
// or arbitrary destinations enter webhook requests.
export function receiver(email: string) {
  const {
    FORMFORGE_WEBHOOK_URL: url,
    FORMFORGE_WEBHOOK_SECRET: secret,
    FORMFORGE_WEBHOOK_OWNER: owner
  } = process.env;
  if (url && secret && owner === email && URL.canParse(url) && new URL(url).protocol === 'https:')
    return { url, secret };
}
export async function notices(f: FormRecord, row: Entry, email: string) {
  const mail = mailtrapConfig(process.env);
  const hook = receiver(email);
  const jobs: Promise<unknown>[] = [];
  if (mail && f.config.notify)
    jobs.push(
      sendAccountMail(mail, email, undefined, {
        subject: 'New FormForge response',
        message:
          'A response was received for ' +
          f.config.title +
          '. Review it at ' +
          mail.origin +
          root +
          '?form=' +
          f['_id']
      })
    );
  if (hook && f.config.hook) {
    const body = JSON.stringify({
      event: 'form.submitted',
      form: f['_id'],
      response: row.id,
      at: row.at
    });
    jobs.push(
      fetch(hook.url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: {
          'Content-Type': 'application/json',
          'X-FormForge-Signature': createHmac('sha256', hook.secret).update(body).digest('hex')
        },
        body
      }).then(async (r) => {
        await r.body?.cancel();
        if (!r.ok) throw Error('Webhook rejected');
      })
    );
  }
  for (const job of await Promise.allSettled(jobs))
    if (job.status === 'rejected') console.warn('FormForge notification delivery failed.');
}
