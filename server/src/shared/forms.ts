import { z } from 'zod';
import { artworkFields } from './profile-art.ts';

export const root = '/tools/formforge';
export const types = {
  text: 'Short answer',
  paragraph: 'Long answer',
  name: 'Full name',
  email: 'Email',
  tel: 'Phone',
  url: 'Website',
  number: 'Number',
  integer: 'Whole number',
  date: 'Date',
  time: 'Time',
  month: 'Month',
  datetime: 'Date and time',
  radio: 'Single choice',
  select: 'Dropdown',
  multi: 'Multiple choice',
  yesno: 'Yes or no',
  rating: 'Star rating',
  scale: 'Scale 1–10',
  nps: 'Recommendation 0–10',
  consent: 'Consent',
  color: 'Color',
  file: 'File upload',
  address: 'Address',
  percent: 'Percentage'
} as const;
export type Kind = keyof typeof types;
export const themes = {
  Forest: '#11665b',
  Ink: '#304061',
  Iris: '#6145af',
  Wine: '#913460',
  Clay: '#a3441e'
};
const single = z
  .string()
  .trim()
  .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u);
const line = single.min(1).max(90);
export const email = z.email().max(180).toLowerCase();
export const question = z.strictObject({
  id: z.uuid(),
  kind: z.enum(Object.keys(types) as Kind[]),
  label: single.min(1).max(180),
  required: z.boolean(),
  page: z.int().min(1).max(8),
  options: z.array(single.max(80)).max(20),
  correct: single.max(80),
  when: z.strictObject({ id: z.uuid(), equals: single.max(80) }).optional()
});
export type Question = z.infer<typeof question>;
export const definition = z.strictObject({
  title: line,
  description: z.string().trim().max(900),
  theme: z.enum(Object.keys(themes) as (keyof typeof themes)[]),
  banner: artworkFields.banner.unwrap(),
  questions: z.array(question).min(1).max(30),
  limit: z.int().min(1).max(100),
  deadline: z.union([z.literal(''), z.iso.datetime()]),
  unique: z.boolean(),
  quiz: z.boolean(),
  issuer: single.max(90),
  pass: z.int().min(0).max(100),
  event: z.union([z.literal(''), z.uuid()]),
  notify: z.boolean(),
  hook: z.boolean(),
  thanks: single.max(240)
});
export type Definition = z.infer<typeof definition>;
export type PublicForm = Omit<Definition, 'notify' | 'hook'> & { version: number };
export type Answers = Record<string, string | string[]>;
export type Entry = {
  id: string;
  name: string;
  email: string;
  at: string;
  answers: Answers;
  score: number;
  total: number;
  certificate?: string;
  attachment?: string;
};
export type Role = 'owner' | 'editor' | 'viewer';
export type Workspace = {
  id: string;
  role: Role;
  version: number;
  live: boolean;
  config: Definition;
  team: { email: string; role: Exclude<Role, 'owner'> }[];
  count: number;
  hasKey: boolean;
  mailReady: boolean;
  hookReady: boolean;
};
export type Summary = Pick<Workspace, 'id' | 'role' | 'live' | 'count'> & { title: string };
export const custom = (kind: Kind) => ['multi', 'select', 'radio'].includes(kind);
export function choices(q: Question) {
  if (custom(q.kind)) return q.options;
  if (q.kind === 'yesno') return ['Yes', 'No'];
  if (q.kind === 'consent') return ['Agreed'];
  if (q.kind === 'rating') return ['1', '2', '3', '4', '5'];
  if (q.kind === 'nps' || q.kind === 'scale')
    return Array.from({ length: 11 }, (_, i) => String(i)).slice(q.kind === 'scale' ? 1 : 0);
  return [];
}
export function issue(d: Definition) {
  const earlier = new Map<string, Question>();
  let page = 0,
    files = 0;
  for (const q of d.questions) {
    if (earlier.has(q.id) || q.page < page || q.page > page + 1)
      return 'Keep pages in order, starting with page 1, without gaps.';
    page = q.page;
    if (q.kind === 'file' && ++files > 1) return 'Use one file upload per form.';
    if (
      custom(q.kind) &&
      (q.options.length < 2 ||
        q.options.some((o) => !o) ||
        new Set(q.options).size !== q.options.length)
    )
      return 'Provide at least two distinct options for ' + q.label + '.';
    if (q.when) {
      const parent = earlier.get(q.when.id);
      if (!parent || !choices(parent).includes(q.when.equals))
        return 'Choose a valid earlier answer for ' + q.label + '.';
    }
    if (q.correct && (q.kind === 'multi' || !choices(q).includes(q.correct)))
      return 'Check the answer key for ' + q.label + '.';
    earlier.set(q.id, q);
  }
  if (d.quiz && !d.questions.some((q) => q.correct && !q.when))
    return 'Set a correct answer on at least one unconditional question.';
  return '';
}
// Only earlier visible answers may affect later questions, including across pages.
export function visible(questions: Question[], values: Answers) {
  const seen = new Set<string>();
  return questions.filter((q) => {
    if (q.when) {
      const a = values[q.when.id];
      if (
        !seen.has(q.when.id) ||
        !(Array.isArray(a) ? a.includes(q.when.equals) : a === q.when.equals)
      )
        return false;
    }
    seen.add(q.id);
    return true;
  });
}
export const attachment =
  /^data:application\/pdf;base64,JVBERi0[A-Za-z0-9+/]*={0,2}$|^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$|^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/;
function valid(q: Question, a: string | string[]) {
  const options = choices(q);
  if (q.kind === 'multi')
    return Array.isArray(a) && new Set(a).size === a.length && a.every((v) => options.includes(v));
  if (typeof a !== 'string') return false;
  if (options.length) return options.includes(a);
  if (q.kind === 'file') return a.length <= 524320 && attachment.test(a);
  if (
    a.length > (q.kind === 'paragraph' ? 2000 : 320) ||
    /[\p{Cc}\p{Bidi_Control}]/u.test(a.replaceAll(/[\r\n\t]/g, ''))
  )
    return false;
  switch (q.kind) {
    case 'email':
      return email.safeParse(a).success;
    case 'tel':
      return /^[+()0-9 .-]{5,32}$/.test(a) && a.replace(/\D/g, '').length >= 5;
    case 'url':
      return z.httpUrl().safeParse(a).success;
    case 'integer':
      return /^-?\d+$/.test(a) && Number.isSafeInteger(Number(a));
    case 'number':
    case 'percent':
      return (
        /^-?\d+(\.\d+)?$/.test(a) &&
        Number.isFinite(+a) &&
        (q.kind !== 'percent' || (+a >= 0 && +a <= 100))
      );
    case 'date':
      return z.iso.date().safeParse(a).success;
    case 'month':
      return z.iso.date().safeParse(a + '-01').success;
    case 'time':
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(a);
    case 'datetime':
      return z.iso.datetime({ local: true, precision: -1 }).safeParse(a);
    case 'color':
      return /^#[0-9a-f]{6}$/i.test(a);
    default:
      return true;
  }
}
export function evaluate(questions: Question[], values: Answers, quiz: boolean) {
  const answers: Answers = {};
  let score = 0,
    total = 0;
  for (const q of visible(questions, values)) {
    const raw = values[q.id];
    const value = typeof raw === 'string' && !choices(q).length ? raw.trim() : raw;
    if (quiz && q.correct) {
      total++;
      if (q.correct === value) score++;
    }
    if (!value?.length) {
      if (q.required) return { error: 'Required: ' + q.label };
      continue;
    }
    if (!valid(q, value)) return { error: 'Check your answer to ' + q.label + '.' };
    answers[q.id] = value;
  }
  return { answers, score, total };
}
export const submission = z.strictObject({
  version: z.int().positive(),
  name: line,
  email,
  answers: z.record(
    z.uuid(),
    z.union([z.string().max(524320), z.array(z.string().max(80)).max(20)])
  ),
  consent: z.literal(true)
});
