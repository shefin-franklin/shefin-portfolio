// Convert a 1-based list to bounded, unique indices in the requested order.
export function pages(input: string, count: number) {
  if (!input.trim()) return Array.from({ length: count }, (_, i) => i);
  const result = new Set<number>();
  for (const part of input.split(',')) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part.trim());
    const start = Number(match?.[1]),
      end = Number(match?.[2] ?? start);
    if (!match || start < 1 || end < start || end > count)
      throw Error('Enter page numbers or ranges between 1 and ' + count + '.');
    for (let n = start; n <= end; n++) result.add(n - 1);
  }
  return [...result];
}
