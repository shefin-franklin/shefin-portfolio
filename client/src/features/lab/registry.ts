import type { Tool } from './core.ts';
import { money } from './money.ts';
import { math } from './math.ts';
import { geometry } from './geometry.ts';
import { units } from './units.ts';
import { developer } from './developer.ts';
import { writing } from './writing.ts';
import { time } from './time.ts';
import { engineering } from './engineering.ts';

function collection<T extends Record<string, Tool>, I extends string>(
  group: string,
  icon: I,
  tools: T
) {
  return Object.fromEntries(
    Object.entries(tools).map(([id, item]) => [id, { ...item, icon, group }])
  ) as Record<keyof T, Tool & { group: string; icon: I }>;
}
export const lab = {
  ...collection('Money', 'creditCard', money),
  ...collection('Math', 'trendingUp', math),
  ...collection('Geometry', 'crop', geometry),
  ...collection('Units', 'flipHorizontal', units),
  ...collection('Writing', 'text', writing),
  ...collection('Developer', 'code', developer),
  ...collection('Time', 'clock', time),
  ...collection('Engineering', 'settings', engineering)
};
export type Utility = keyof typeof lab;
export const utilityIds = Object.keys(lab) as Utility[];
export function isUtility(s: string): s is Utility {
  return Object.hasOwn(lab, s);
}
