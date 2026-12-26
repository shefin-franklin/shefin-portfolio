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

export function retainedPages(input: string, count: number) {
  if (!input.trim()) throw Error('Specify which pages to remove.');
  const removed = new Set(pages(input, count));
  if (removed.size === count) throw Error('Keep at least one page.');
  return Array.from({ length: count }, (_, i) => i).filter((i) => !removed.has(i));
}
export function selectionError(files: Pick<File, 'size'>[]) {
  if (files.some((file) => !file.size)) return 'Choose a PDF that is not empty.';
  if (files.length > 20 || files.reduce((sum, file) => sum + file.size, 0) > 50 * 1024 ** 2)
    return 'Use up to 20 PDFs totalling 50 MB or less.';
  return '';
}
