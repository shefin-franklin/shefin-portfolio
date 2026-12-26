import { admissions } from '../shared/events.ts';
import { z } from 'zod';
import { origin } from '../config/env.ts';
import { eventRoot } from '../shared/events.ts';
import { change, confirm, EventError, loadEvent, promote, requireThat } from '../models/events.ts';
export function merchant(email: string) {
  return Boolean(
    origin?.startsWith('https://') &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    process.env.EVENTFORGE_MERCHANT_EMAIL?.trim().toLowerCase() === email.toLowerCase()
  );
}
const linkSchema = z.object({
  id: z.string().regex(/^plink_[A-Za-z0-9]+$/),
  amount: z.number(),
  amount_paid: z.number(),
  currency: z.literal('INR'),
  reference_id: z.string(),
  short_url: z.string(),
  status: z.string()
});
async function provider(path: string, body?: object) {
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret } = process.env;
  requireThat(key && secret, 'Payment service is unavailable.', 503);
  try {
    const res = await fetch('https://api.razorpay.com/v1/payment_links' + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64'),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw Error();
    return linkSchema.parse(await res.json());
  } catch {
    throw new EventError('Razorpay is unavailable. Check your reservation before retrying.', 503);
  }
}
export async function checkout(id: string, user: string) {
  const { guest, details } = await change(id, (e) => {
    const guest = e.guests.find((g) => g.user === user);
    requireThat(
      e.phase !== 'cancelled' && guest?.status === 'payment' && !guest.link,
      'No reservation available for checkout.'
    );
    requireThat(
      guest.until! > Date.now() + 16 * 60000,
      'Checkout window closed. The unpaid seat will be released shortly.'
    );
    requireThat(
      !guest.creating || guest.creating < Date.now() - 30000,
      'Checkout is already starting.'
    );
    guest.creating = Date.now();
    return { guest, details: e.details };
  });
  const amount = details.price * 100 * admissions(guest);
  let link;
  try {
    link = await provider('', {
      amount,
      currency: 'INR',
      accept_partial: false,
      reference_id: guest.key,
      description: 'EventForge ticket',
      expire_by: Math.floor(guest.until! / 1000),
      notify: { sms: false, email: false },
      reminder_enable: false,
      callback_url: origin + eventRoot + '/' + id,
      callback_method: 'get'
    });
    requireThat(
      link.amount === amount &&
        link.reference_id === guest.key &&
        link.status === 'created' &&
        /^https:\/\/(?:rzp\.io|rzp\.to|(?:[a-z0-9-]+\.)?razorpay\.com)\//i.test(link.short_url),
      'Invalid checkout response.',
      502
    );
  } catch (error) {
    // A failed checkout must not trap the attendee in an unwithdrawable hold.
    await change(id, (e) => {
      const g = e.guests.find((row) => row.key === guest.key);
      if (g && g.creating === guest.creating) delete g.creating;
    });
    throw error;
  }
  return change(id, (e) => {
    const g = e.guests.find((row) => row.key === guest.key);
    requireThat(
      g && g.status === 'payment' && !g.link && e.phase !== 'cancelled',
      'Reservation changed.'
    );
    g.link = link.id;
    g.payUrl = link.short_url;
    g.lastSync = Date.now();
    delete g.creating;
    return link.short_url;
  });
}
// Query the stored payment link directly. Browser return parameters never issue a ticket.
export async function reconcile(id: string, user: string) {
  const event = await loadEvent(id);
  const guest = event.guests.find((g) => g.user === user);
  requireThat(guest?.status === 'payment' && guest.link, 'No pending checkout.');
  const link = await provider('/' + guest.link);
  requireThat(
    link.id === guest.link &&
      link.reference_id === guest.key &&
      link.amount === event.details.price * 100 * admissions(guest),
    'Payment does not match this reservation.',
    409
  );
  return change(id, (e) => {
    const g = e.guests.find((row) => row.key === guest.key && row.link === link.id);
    requireThat(g, 'Reservation unavailable.');
    if (g.status === 'confirmed') return 'Payment already verified.';
    g.lastSync = Date.now();
    if (link.status === 'paid' && link.amount_paid === link.amount) {
      g.paymentId = link.id;
      confirm(g);
      return 'Payment verified. Your ticket is ready.';
    }
    if (['cancelled', 'expired'].includes(link.status) && !link.amount_paid) {
      e.guests = e.guests.filter((row) => row !== g);
      promote(e);
      return 'Checkout expired. The seat has been released.';
    }
    return 'Waiting for Razorpay to confirm payment.';
  });
}
