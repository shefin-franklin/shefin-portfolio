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
const attachment = z.object({ id: text, name: text, size: z.number(), type: text });
const message = z.object({
  id: text,
  author: text,
  sender: z.enum(['user', 'contact']),
  timestamp: text,
  text,
  attachments: z.array(attachment).optional()
});
const conversation = z.object({
  id: text,
  name: text,
  title: text,
  status: z.enum(['online', 'offline']),
  unread: z.number(),
  initials: text,
  messages: z.array(message),
  quickReplies: z.array(text),
  autoReplies: z.array(text)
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
  chat: z.object({
    conversations: z.array(conversation),
    selectedConversationId: text,
    replyCursor: z.record(text, z.number())
  }),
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
    website: z.union([z.literal(''), z.url()])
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
