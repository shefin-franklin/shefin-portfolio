import { calc, tool, text, n, pos, signed, count, check, fmt, results } from './core.ts';
const a = signed('First number', 12),
  b = signed('Second number', 18);
const data = text('Numbers separated by spaces or commas', '4, 8, 8, 10, 15');
function list(s: string) {
  check(!/(^,|,$|,\s*,)/.test(s.trim()), 'Fill in each number between commas.');
  const v = s
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  check(
    v.length <= 5000 && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e12),
    'Use up to 5,000 finite numbers.'
  );
  return v;
}
function gcd(x: number, y: number) {
  while (y) [x, y] = [y, x % y];
  return x;
}
const whole = (label: string, v: number) => n(label, v, 1, 10000000, true);
export const math = {
  'percent-change': calc(
    'Percentage change',
    'Measure relative change from a positive starting value.',
    [pos('Original', 80), signed('New value', 95)],
    (x, y) => ({ Difference: y - x, 'Change (%)': (100 * (y - x)) / x })
  ),
  'ratio-reducer': calc(
    'Simplify a ratio',
    'Reduce two whole quantities to their smallest ratio.',
    [whole('Left', 48), whole('Right', 72)],
    (x, y) => ({ Ratio: x / gcd(x, y) + ' : ' + y / gcd(x, y) })
  ),
  'common-multiples': calc(
    'GCD and LCM',
    'Find the greatest common divisor and least common multiple.',
    [whole('First integer', 24), whole('Second integer', 36)],
    (x, y) => ({ GCD: gcd(x, y), LCM: (x * y) / gcd(x, y) })
  ),
  'quadratic-roots': calc(
    'Quadratic roots',
    'Solve ax² + bx + c = 0, including complex roots.',
    [signed('a', 1), signed('b', -5), signed('c', 6)],
    (x, y, z) => {
      check(x !== 0, 'The quadratic coefficient cannot be zero.');
      const d = y * y - 4 * x * z,
        q = -0.5 * (y + (y < 0 ? -1 : 1) * Math.sqrt(Math.abs(d)));
      return {
        Discriminant: d,
        Roots:
          d < 0
            ? fmt(-y / (2 * x)) + ' ± ' + fmt(Math.sqrt(-d) / Math.abs(2 * x)) + 'i'
            : d === 0
              ? fmt(-y / (2 * x))
              : fmt(q / x) + ', ' + fmt(z / q)
      };
    }
  ),
  'line-equation': calc(
    'Line through points',
    'Find slope and intercept or identify a vertical line.',
    [signed('x₁', 1), signed('y₁', 3), signed('x₂', 4), signed('y₂', 9)],
    (x, y, u, v) => {
      check(x !== u || y !== v, 'Choose two distinct points.');
      const m = (v - y) / (u - x);
      return {
        Equation:
          x === u
            ? 'x = ' + fmt(x)
            : 'y = ' + fmt(m) + 'x ' + (y - m * x < 0 ? '− ' : '+ ') + fmt(Math.abs(y - m * x))
      };
    }
  ),
  'number-summary': tool(
    'Descriptive statistics',
    'Compute mean, median, range and population standard deviation.',
    [data],
    ([s]) => {
      const v = list(s).toSorted((x, y) => x - y),
        k = v.length,
        mean = v.reduce((x, y) => x + y, 0) / k;
      return results({
        Count: k,
        Mean: mean,
        Median: (v[Math.floor(k / 2)] + v[Math.floor((k - 1) / 2)]) / 2,
        Range: v[k - 1] - v[0],
        'Standard deviation': Math.sqrt(v.reduce((sum, x) => sum + (x - mean) ** 2, 0) / k)
      });
    }
  ),
  'weighted-average': tool(
    'Weighted average',
    'Combine scores with nonnegative weights.',
    [text('Scores', '70 90 80'), text('Weights', '1 2 1')],
    ([s, w]) => {
      const v = list(s),
        weights = list(w),
        sum = weights.reduce((x, y) => x + y, 0);
      check(
        sum > 0 && weights.every((x) => x >= 0) && weights.length === v.length,
        'Provide one nonnegative weight per score and a positive total.'
      );
      return results({ 'Weighted mean': v.reduce((t, x, i) => t + x * weights[i], 0) / sum });
    }
  ),
  'arithmetic-series': calc(
    'Arithmetic series',
    'Find the nth term and sum for a constant step.',
    [a, signed('Step', 3), count('Terms', 10)],
    (x, d, k) => ({ 'Last term': x + (k - 1) * d, Sum: (k * (2 * x + (k - 1) * d)) / 2 })
  ),
  'geometric-series': calc(
    'Geometric series',
    'Find the nth term and sum for a constant multiplier.',
    [a, signed('Multiplier', 2), count('Terms', 8, 500)],
    (x, r, k) => ({
      'Last term': x * r ** (k - 1),
      Sum: r === 1 ? x * k : (x * (1 - r ** k)) / (1 - r)
    })
  ),
  combinations: calc(
    'Combinations and permutations',
    'Count selections with and without order, without replacement.',
    [count('Items', 12, 100), count('Selected', 3, 100)],
    (x, k) => {
      check(k <= x, 'Selection exceeds available items.');
      let p = BigInt(1),
        f = BigInt(1);
      for (let i = 0; i < k; i++) {
        p *= BigInt(x - i);
        f *= BigInt(i + 1);
      }
      return { Combinations: String(p / f), Permutations: String(p) };
    }
  ),
  logarithm: calc(
    'Logarithm',
    'Compute a logarithm in a chosen base.',
    [pos('Value', 1024), pos('Base', 2)],
    (x, r) => {
      check(r !== 1, 'Base cannot be one.');
      return { Logarithm: Math.log(x) / Math.log(r) };
    }
  ),
  'z-score': calc(
    'Standard score',
    'Measure deviations from the population mean.',
    [a, signed('Mean', 10), pos('Standard deviation', 2)],
    (x, m, s) => ({ 'Z-score': (x - m) / s })
  ),
  'matrix-inverse': calc(
    '2 × 2 matrix inverse',
    'Find determinant and inverse for a matrix entered row by row.',
    [a, b, signed('Bottom left', 3), signed('Bottom right', 6)],
    (x, y, z, w) => {
      const det = x * w - y * z;
      return {
        Determinant: det,
        Inverse: det
          ? '\n' +
            [w, -y, -z, x]
              .map((t) => fmt(t / det))
              .reduce((s, t, i) => s + (i === 2 ? '\n' : '  ') + t, '')
          : 'Singular matrix'
      };
    }
  )
};
