import { profileWebsite } from '../shared/profile-website.ts';
import { z } from 'zod';
const text = z.string();
const task = z.object({
  id: text,
  title: text,
  priority: z.enum(['low', 'medium', 'high']),
  description: text.optional(),
  assignee: text.optional(),
  dueDate: text.optional()
});
const notification = z.object({
  id: text,
  title: text,
  body: text,
  status: z.enum(['read', 'unread']),
  createdAt: text,
  actions: z
    .array(z.object({ id: text, label: text, type: text, style: text.optional() }))
    .optional()
});
export const schemas = {
  kanban: z.object({
    columns: z.object({ backlog: z.array(task), inProgress: z.array(task), done: z.array(task) })
  }),
  notifications: z.object({ notifications: z.array(notification) }),
  profile: z.object({
    name: text.trim().min(2).max(50),
    username: text.regex(/^[a-z0-9_]{3,24}$/),
    email: z.email(),
    photo: z
      .string()
      .max(700000)
      .regex(/^data:image\/(webp|png);base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
    bio: text.max(160),
    website: profileWebsite
  }),
  account: z.object({ language: text, timezone: text, dateFormat: text }),
  preferences: z.object({
    notifyAbout: text,
    productUpdates: z.boolean(),
    weeklyDigest: z.boolean(),
    securityAlerts: z.boolean(),
    mentions: z.boolean(),
    comments: z.boolean(),
    taskUpdates: z.boolean()
  })
};
