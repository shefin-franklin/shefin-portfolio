export type Field = {
  label: string;
  example: string;
  min?: number;
  max?: number;
  integer?: boolean;
  options?: string[];
  text?: boolean;
};
export type Tool = {
  title: string;
  description: string;
  fields: Field[];
  run: (values: string[]) => string;
};
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
export const n = (label: string, example: number, min = 0, max = 1e12, integer = false): Field => ({
  label,
  example: String(example),
  min,
  max,
  integer
});
export const pos = (label: string, v: number) => n(label, v, 1e-9);
export const signed = (label: string, v: number) => n(label, v, -1e12);
export const count = (label: string, v: number, max = 100000) => n(label, v, 1, max, true);
export const text = (label: string, example: string): Field => ({ label, example, text: true });
export const choice = (label: string, options: string[]): Field => ({
  label,
  options,
  example: options[0]
});
export function fmt(x: number) {
  check(Number.isFinite(x), 'Result is outside the supported range.');
  return Number(x.toPrecision(12)).toLocaleString('en-US', {
    maximumSignificantDigits: 12,
    useGrouping: false
  });
}
export function results(values: Record<string, number | string>) {
  return Object.entries(values)
    .map(([label, value]) => label + '  ·  ' + (typeof value === 'string' ? value : fmt(value)))
    .join('\n');
}
export function tool(
  title: string,
  description: string,
  fields: Field[],
  calculate: (v: string[]) => string
): Tool {
  return {
    title,
    description,
    fields,
    run(values) {
      check(fields.length === values.length, 'Complete all fields.');
      fields.forEach((f, i) => {
        const v = values[i];
        check(v?.trim() && v.length <= 30000, 'Enter ' + f.label + ' (up to 30,000 characters).');
        if (f.options) check(f.options.includes(v), 'Choose a valid option.');
        else if (!f.text) {
          const a = Number(v);
          check(
            /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()) &&
              Number.isFinite(a) &&
              a >= f.min! &&
              a <= f.max! &&
              (!f.integer || Number.isInteger(a)),
            f.label +
              ' must be ' +
              (f.integer ? 'a whole number ' : '') +
              'between ' +
              f.min +
              ' and ' +
              f.max +
              '.'
          );
        }
      });
      const output = calculate(values);
      check(output.length <= 500000, 'Use a smaller input.');
      return output;
    }
  };
}
export function calc(
  title: string,
  description: string,
  fields: Field[],
  fn: (...v: number[]) => Record<string, number | string>
) {
  return tool(title, description, fields, (v) => results(fn(...v.map(Number))));
}
