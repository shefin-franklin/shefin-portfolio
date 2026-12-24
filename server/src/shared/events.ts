import { z } from 'zod';
import { artworkFields } from './profile-art.ts';

export const eventRoot = '/tools/eventforge';
export const accents = {
  Iris: '#5841ac',
  Lagoon: '#09665c',
  Berry: '#973856',
  Ember: '#a74619',
  Midnight: '#283953'
};
export const categories = [
  'Workshop',
  'Conference',
  'Festival',
  'Seminar',
  'Competition',
  'Meetup',
  'Other'
] as const;
export const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u);
const question = z.strictObject({
  label: line(90).min(1),
  required: z.boolean(),
  choices: z.array(line(50).min(1)).max(10)
});
export const detailsSchema = z.strictObject({
  contact: z.union([z.literal(''), z.email().max(180)]),
  title: line(90).min(2),
  host: line(90).min(2),
  category: z.enum(categories),
  description: z.string().trim().min(5).max(2400),
  venue: line(180).min(2),
  timeZone: z
    .string()
    .max(80)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions();
        return true;
      } catch {
        return false;
      }
    })
    .optional(),
  start: z.iso.datetime({ precision: 3 }),
  end: z.iso.datetime({ precision: 3 }),
  deadline: z.iso.datetime({ precision: 3 }),
  capacity: z.number().int().min(1).max(1000),
  waitlist: z.boolean(),
  listed: z.boolean(),
  certificates: z.boolean(),
  price: z.number().int().min(0).max(50000),
  theme: z.enum(['Iris', 'Lagoon', 'Berry', 'Ember', 'Midnight']),
  banner: artworkFields.banner.unwrap(),
  questions: z.array(question).max(6)
});
export type Details = z.infer<typeof detailsSchema>;
export type Phase = 'draft' | 'open' | 'paused' | 'cancelled';
export type Role = 'owner' | 'organizer' | 'volunteer';
export type Status = 'waiting' | 'payment' | 'confirmed';
export type Review = { rating: number; comment: string };
export type Ticket = {
  name: string;
  email: string;
  answers: string[];
  registered: string;
  status: Status;
  code?: string;
  checked?: string;
  certificate?: string;
  certificateDate?: string;
  review?: Review;
  until?: number;
  payUrl?: string;
  paymentId?: string;
  position?: number;
};
export type Summary = {
  id: string;
  details: Details;
  phase: Phase;
  version: number;
  confirmed: number;
  waiting: number;
  pending: number;
  checked: number;
  role?: Role;
  status?: Status;
};
export type Team = { email: string; role: Exclude<Role, 'owner'> };
export type Workspace = Summary & {
  cursor: string;
  ticket?: Ticket;
  roster?: Ticket[];
  team?: Team[];
  canCharge?: boolean;
  mail?: boolean;
  address?: string;
  mailFailures?: number;
};
export type Library = { events: Summary[]; canCharge: boolean; mail: boolean };
export const closeTime = (d: Details) =>
  Math.min(Date.parse(d.deadline), Date.parse(d.start) - (d.price ? 35 * 60000 : 0));
export function issue(d: Details) {
  if (!detailsSchema.safeParse(d).success)
    return 'Check required fields, dates, question labels and size limits.';
  if (Date.parse(d.end) <= Date.parse(d.start)) return 'End time must be after the start.';
  if (Date.parse(d.deadline) > Date.parse(d.start))
    return 'Registration must close by the start time.';
  if (d.price && !d.contact) return 'Provide a public contact email for paid events.';
  if (d.price && Date.parse(d.deadline) > Date.parse(d.start) - 35 * 60000)
    return 'Close paid registrations at least 35 minutes before the start.';
  if (new Set(d.questions.map((q) => q.label.trim().toLowerCase())).size !== d.questions.length)
    return 'Use a different label for each question.';
  if (
    d.questions.some((q) => q.choices.length === 1 || new Set(q.choices).size !== q.choices.length)
  )
    return 'Use at least two distinct choices or leave choices empty.';
  return '';
}
export const seats = (e: Summary) => Math.max(0, e.details.capacity - e.confirmed - e.pending);
export function availability(e: Summary, now = Date.now()) {
  if (e.phase === 'cancelled') return 'Cancelled';
  if (e.phase === 'draft') return 'Draft';
  if (now >= Date.parse(e.details.end)) return 'Ended';
  if (now >= closeTime(e.details)) return 'Registration closed';
  if (e.phase === 'paused') return 'Paused';
  if (!seats(e)) return e.details.waitlist && e.waiting < 500 ? 'Waitlist' : 'Full';
  return 'Open';
}
export function ticketPayload(id: string, code: string) {
  return 'eventforge:' + id + ':' + code;
}
export function scanValue(id: string, raw: string) {
  const text = raw.trim();
  const prefix = 'eventforge:' + id + ':';
  const code = text.startsWith(prefix) ? text.slice(prefix.length) : text;
  return z.uuid().safeParse(code).success ? code : '';
}

// Save the date alongside the certificate so later timezone updates cannot alter the record.
export function attendanceDate(instant: string, timeZone = 'UTC') {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(instant));
}
