import { z } from 'zod';
const course = z
  .object({
    name: z.string().trim().min(1).max(60),
    attended: z.int().min(0).max(100000),
    held: z.int().min(0).max(100000),
    target: z.int().min(1).max(100)
  })
  .refine((c) => c.attended <= c.held);
export type Attendance = z.infer<typeof course>;
export function readCourses(value: unknown) {
  const result = z.array(course).max(40).safeParse(value);
  if (!result.success)
    throw Error(
      'Use a course name, whole class counts up to 100,000 and a target of 1–100%. Attended cannot exceed held.'
    );
  const names = result.data.map((c) => c.name.toLowerCase());
  if (new Set(names).size !== names.length) throw Error('Use a different name for each course.');
  return result.data;
}
export function forecast({ attended, held, target }: Attendance) {
  const margin = 100 * attended - target * held;
  if (!held) return 'No classes recorded';
  if (margin < 0 && target === 100) return '100% is no longer attainable';
  const count = margin < 0 ? Math.ceil(-margin / (100 - target)) : Math.floor(margin / target);
  if (!count) return 'Attend the next class to stay on target';
  const classes = count === 1 ? ' class' : ' classes';
  return margin < 0
    ? 'Attend the next ' + count + classes + ' to reach your target'
    : 'You can miss ' + count + classes + ' and stay on target';
}
