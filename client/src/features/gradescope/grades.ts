export const scales = {
  standard: { S: 10, 'A+': 9, A: 8.5, 'B+': 8, B: 7.5, 'C+': 7, C: 6.5, D: 6, P: 5.5, F: 0 },
  alternate: { S: 10, 'A+': 9, A: 8.5, 'B+': 8, B: 7, C: 6, P: 5, F: 0 }
};
export type Scale = keyof typeof scales;
export type Course = { name: string; credits: string; grade: string; points: string };
export type Term = { courses: Course[]; quick: boolean; sgpa: string; credits: string };
export const emptyTerm = (): Term => ({ courses: [], quick: false, sgpa: '', credits: '' });
export const course = (name = '', credits = '3'): Course => ({
  name,
  credits,
  grade: '',
  points: ''
});

export function value(raw: string, max = 10) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  return Number(raw) <= max ? Number(raw) : null;
}
export function gradePoints(row: Course, scale: Scale) {
  if (row.grade === 'points') return value(row.points);
  const grades: Record<string, number> = scales[scale];
  return Object.hasOwn(grades, row.grade) ? grades[row.grade] : null;
}
export type Totals = {
  credits: number;
  weighted: number;
  pending: number;
  failed: number;
  invalid: boolean;
};
function totals(): Totals {
  return { credits: 0, weighted: 0, pending: 0, failed: 0, invalid: false };
}

// Only one input mode contributes per term. Preserve raw quality points until display.
export function semester(term: Term, scale: Scale): Totals {
  const result = totals();
  if (term.quick) {
    if (!term.sgpa && !term.credits) return result;
    const sgpa = value(term.sgpa);
    const credits = value(term.credits, 100);
    if (sgpa === null || !credits) result.invalid = true;
    else {
      result.credits = credits;
      result.weighted = credits * sgpa;
    }
    return result;
  }
  for (const row of term.courses) {
    if (row.grade === 'exclude') continue;
    const credits = value(row.credits, 100);
    if (credits === null) {
      result.invalid = true;
      continue;
    }
    if (credits === 0) continue;
    if (!row.grade) {
      result.pending += credits;
      continue;
    }
    const points = gradePoints(row, scale);
    if (points === null) {
      result.invalid = true;
      continue;
    }
    result.credits += credits;
    result.weighted += credits * points;
    if (!points) result.failed += credits;
  }
  return result;
}

export function cumulative(terms: Totals[]) {
  return terms.reduce(
    (sum, t) => ({
      credits: sum.credits + t.credits,
      weighted: sum.weighted + t.weighted,
      pending: sum.pending + t.pending,
      failed: sum.failed + t.failed,
      invalid: sum.invalid || t.invalid
    }),
    totals()
  );
}
export function average(result: Totals) {
  return result.invalid || !result.credits ? null : result.weighted / result.credits;
}

export function plan(result: Totals, target: number, extra = 0) {
  const remaining = result.pending + extra;
  if (
    result.invalid ||
    remaining <= 0 ||
    extra < 0 ||
    target < 0 ||
    target > 10 ||
    !Number.isFinite(target + extra)
  )
    return null;
  const credits = result.credits + remaining;
  const needed = target * credits - result.weighted;
  return {
    remaining,
    maximum: (result.weighted + 10 * remaining) / credits,
    possible: needed <= 10 * remaining + 1e-8,
    // Round upward so a displayed requirement of 8.33 never promises 8.333...
    required: Math.max(0, Math.ceil((100 * needed) / remaining - 1e-8) / 100)
  };
}

// Start with the lower adjacent passing grade and upgrade the largest courses
// first. Return one feasible example, never a promise about individual marks.
export function suggestions(rows: Course[], scale: Scale, required: number) {
  const pending = rows
    .map((row, index) => ({
      name: row.name.trim() || 'Course ' + (index + 1),
      credits: Number(row.credits),
      index,
      grade: row.grade
    }))
    .filter((row) => !row.grade && row.credits > 0)
    .toSorted((a, b) => b.credits - a.credits);
  if (!pending.length || !Number.isFinite(required) || required > 10) return [];
  const grades = Object.entries(scales[scale])
    .filter(([, v]) => v > 0)
    .toReversed();
  const high = grades.findIndex(([, v]) => v >= required);
  const lower = grades[Math.max(0, high - 1)];
  const upper = grades[high];
  let deficit = (required - lower[1]) * pending.reduce((n, r) => n + r.credits, 0);
  return pending
    .map((row) => {
      const [grade, points] = deficit > 1e-8 ? upper : lower;
      deficit -= (points - lower[1]) * row.credits;
      return { ...row, grade, points };
    })
    .toSorted((a, b) => a.index - b.index);
}
