import { z } from 'zod';
import { patterns, corners } from '../shared/qr-graphics.ts';
import { networks } from '../shared/qr-payload.ts';

const field = z.string().max(2048);
const url = field.min(1);
const phone = field.min(1);
const email = field.min(1);
const direct = [
  z.strictObject({ type: z.literal('url'), url }),
  z.strictObject({ type: z.literal('text'), text: z.string().min(1).max(10000) }),
  z.strictObject({ type: z.literal('phone'), phone }),
  z.strictObject({ type: z.literal('sms'), phone, body: field.optional() }),
  z.strictObject({
    type: z.literal('email'),
    email,
    subject: field.optional(),
    body: field.optional()
  }),
  z.strictObject({
    type: z.literal('contact'),
    first: field.optional(),
    last: field.optional(),
    company: field.optional(),
    email: email.optional(),
    phone: phone.optional(),
    url: url.optional()
  }),
  z.strictObject({ type: z.literal('location'), place: field.min(1) }),
  z.strictObject({
    type: z.literal('social'),
    network: z.enum(Object.keys(networks)),
    handle: field.min(1)
  }),
  z.strictObject({
    type: z.literal('wifi'),
    ssid: field.min(1),
    security: z.enum(['WPA', 'WEP', 'nopass']).optional(),
    hidden: z.boolean().optional(),
    password: field.optional()
  })
] as const;
const multi = z.strictObject({
  type: z.literal('multi-link'),
  links: z
    .array(z.strictObject({ url, label: z.string().max(60) }))
    .min(2)
    .max(10)
});
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const design = z.strictObject({
  ink: color.optional(),
  paper: color.optional(),
  pattern: z.enum(patterns).optional(),
  corner: z.enum(corners).optional(),
  level: z.enum(['M', 'Q', 'H']).optional(),
  margin: z.number().int().min(4).max(10).optional(),
  logo: z
    .string()
    .max(131072)
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/)
    .optional()
});
export const imageInput = z.strictObject({
  content: z.discriminatedUnion('type', direct),
  design: design.optional(),
  size: z.literal([512, 1024, 2048]).default(1024),
  format: z.enum(['png', 'svg']).default('png')
});
export const label = z
  .string()
  .trim()
  .max(60)
  .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u);
export const scanLimit = z.number().int().min(1).max(1000000);
export const codeInput = imageInput.extend({
  content: z.discriminatedUnion('type', [...direct, multi]),
  label: label.default(''),
  password: z.string().min(12).max(256).optional(),
  limit: scanLimit.optional(),
  expires: z.iso.datetime().optional()
});
export const patchInput = z
  .strictObject({ label: label.optional(), paused: z.boolean().optional() })
  .refine((value) => value.label !== undefined || value.paused !== undefined);
export const identifier = z.string().regex(/^[a-f0-9]{32}$/);
export type CodeInput = z.infer<typeof codeInput>;
