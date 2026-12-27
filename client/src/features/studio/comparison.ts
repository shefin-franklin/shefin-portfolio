const lines = (s: string) => (s ? s.split(/\r\n?|\n/) : []);
export type Difference = {
  kind: 'removed' | 'added' | 'same';
  left?: number;
  right?: number;
  text: string;
};
export function compareLines(
  before: string,
  after: string,
  ignoreCase = false,
  ignoreSpaces = false
) {
  const a = lines(before),
    b = lines(after);
  if (a.length > 2000 || b.length > 2000) throw Error('Compare up to 2,000 lines per side.');
  const key = (s: string) => {
    const text = ignoreSpaces ? s.trim().replace(/\s+/g, ' ') : s;
    return ignoreCase ? text.toLowerCase() : text;
  };
  // Intern lines so the bounded LCS table only compares integers.
  const ids = new Map<string, number>();
  function id(line: string) {
    const k = key(line);
    if (!ids.has(k)) ids.set(k, ids.size);
    return ids.get(k);
  }
  const x = a.map(id),
    y = b.map(id),
    stride = b.length + 1;
  const lengths = new Uint16Array((a.length + 1) * stride);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const k = i * stride + j;
      lengths[k] =
        x[i] === y[j] ? 1 + lengths[k + stride + 1] : Math.max(lengths[k + stride], lengths[k + 1]);
    }
  }
  const rows: Difference[] = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    const k = i * stride + j;
    if (i < a.length && j < b.length && x[i] === y[j]) {
      rows.push({ kind: 'same', left: i + 1, right: j + 1, text: b[j] });
      i++;
      j++;
    } else if (i < a.length && (j === b.length || lengths[k + stride] >= lengths[k + 1]))
      rows.push({ kind: 'removed', left: i + 1, text: a[i++] });
    else rows.push({ kind: 'added', right: j + 1, text: b[j++] });
  }
  return rows;
}
export const signs = { added: '+', removed: '-', same: ' ' };
export function report(rows: Difference[]) {
  return rows
    .map(
      (r) =>
        String(r.left ?? '').padStart(4) +
        ' ' +
        String(r.right ?? '').padStart(4) +
        ' ' +
        signs[r.kind] +
        ' ' +
        r.text
    )
    .join('\n');
}
