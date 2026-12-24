import { z } from 'zod';
import { artworkFields } from './profile-art.ts';
import { validPhone } from './content-lines.ts';
import { normalizeDestination } from './short-links.ts';

export const templates = ['Modern', 'Classic', 'Compact'] as const;
export const accents = {
  Pine: '#126557',
  Ocean: '#1b518c',
  Wine: '#8f3151',
  Plum: '#61429a',
  Ink: '#263346'
};
const line = (limit: number) =>
  z
    .string()
    .max(limit)
    .regex(/^[^\p{Cc}\p{Bidi_Control}]*$/u);
const paragraph = z
  .string()
  .max(1600)
  .refine((value) => !/[\p{Cc}\p{Bidi_Control}]/u.test(value.replaceAll('\n', '')));
export const entrySchema = z.strictObject({
  title: line(110),
  organization: line(110),
  dates: line(50),
  link: line(240),
  description: paragraph
});
const sectionSchema = z.strictObject({
  heading: line(48),
  text: paragraph,
  entries: z.array(entrySchema).max(12)
});
// A single contract for browser backups, drafts and the public snapshot.
// Incomplete fields can be saved locally. Publishing requires a separate check.
export const resumeSchema = z
  .strictObject({
    version: z.literal(1),
    template: z.enum(templates),
    accent: z.enum(['Pine', 'Ocean', 'Wine', 'Plum', 'Ink'] as const),
    name: line(90),
    role: line(100),
    email: line(150),
    phone: line(40),
    location: line(100),
    website: line(240),
    linkedin: line(240),
    github: line(240),
    photo: artworkFields.photo,
    summary: paragraph,
    sections: z.array(sectionSchema).max(12)
  })
  .refine(
    (doc) => doc.sections.reduce((sum, s) => sum + s.entries.length, 0) <= 40,
    'Use up to 40 entries.'
  );
export type Resume = z.infer<typeof resumeSchema>;
export type Section = Resume['sections'][number];
export type Entry = z.infer<typeof entrySchema>;
export type Publication = { id: string; revision: string; updated: string; resume: Resume };
export function hasContent(section: Section) {
  return (
    !!section.text.trim() ||
    section.entries.some((entry) => Object.values(entry).some((v) => v.trim()))
  );
}
export function resumeIssue(doc: Resume) {
  if (!resumeSchema.safeParse(doc).success)
    return 'Check field lengths and remove unsupported control characters.';
  if (!doc.name.trim()) return 'Enter your full name.';
  if (doc.email.trim() && !z.email().safeParse(doc.email.trim()).success)
    return 'Check your email address.';
  if (doc.phone.trim() && !validPhone(doc.phone)) return 'Check your phone number.';
  for (const field of ['website', 'linkedin', 'github'] as const)
    if (doc[field].trim() && !normalizeDestination(doc[field]))
      return 'Enter a valid HTTPS link for ' + field + '.';
  for (const section of doc.sections) {
    if (!hasContent(section)) continue;
    if (!section.heading.trim()) return 'Give every populated section a heading.';
    for (const entry of section.entries) {
      if (entry.link.trim() && !normalizeDestination(entry.link))
        return 'Check the link in ' + section.heading + '.';
      if (Object.values(entry).some((v) => v.trim()) && !entry.title.trim())
        return 'Add the missing title in ' + section.heading + '.';
    }
  }
  if (!doc.summary.trim() && !doc.sections.some(hasContent))
    return 'Add a summary or at least one section.';
  return '';
}
