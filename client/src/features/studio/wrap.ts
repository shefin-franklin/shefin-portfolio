const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;

export function wrap(text: string, limit: number, measure: (value: string) => number) {
  const lines: string[] = [];
  let row = '';
  for (const word of text.trim().split(/\s+/)) {
    if (row && measure(row + ' ' + word) <= limit) {
      row += ' ' + word;
      continue;
    }
    if (row) lines.push(row);
    row = '';
    if (measure(word) <= limit) {
      row = word;
      continue;
    }
    const glyphs = segmenter?.segment(word) ?? word;
    for (const part of glyphs) {
      const glyph = typeof part === 'string' ? part : part.segment;
      if (row && measure(row + glyph) > limit) {
        lines.push(row);
        row = '';
      }
      row += glyph;
    }
  }
  if (row) lines.push(row);
  return lines;
}
