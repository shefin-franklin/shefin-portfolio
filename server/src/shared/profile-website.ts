import { z } from 'zod';

// Workspace profiles may omit the website. Never store a script URL or embedded credentials.
export const profileWebsite = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    if (!/^https?:\/\//i.test(value) || !URL.canParse(value)) return false;
    const url = new URL(value);
    return !url.username && !url.password;
  }, 'Enter an HTTP or HTTPS website without embedded credentials.');
