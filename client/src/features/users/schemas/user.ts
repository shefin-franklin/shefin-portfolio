import * as z from 'zod';

export const userSchema = z.object({
  first_name: z.string().trim().max(200).min(2, 'First name must be at least 2 characters'),
  last_name: z.string().trim().max(200).min(2, 'Last name must be at least 2 characters'),
  email: z.string().trim().max(254).pipe(z.email('Please enter a valid email')),
  phone: z.string().trim().max(60).min(1, 'Phone number is required'),
  role: z.string().trim().max(200).min(1, 'Please select a job title'),
  status: z.string().trim().max(200).min(1, 'Please select a status')
});

export type UserFormValues = z.infer<typeof userSchema>;
