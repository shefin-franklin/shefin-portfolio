import { accents, hasContent, type Resume } from '#shared/resume';
import { normalizeDestination } from '#shared/short-links';

export const width = 595,
  height = 842;
export type Line = {
  text: string;
  x: number;
  y: number;
  size: number;
  bold: boolean;
  color: string;
  href?: string;
  rule?: number;
};
export type Measure = (text: string, size: number, bold: boolean) => number;
export const family = (doc: Resume) =>
  doc.template === 'Classic' ? '"Times New Roman", serif' : 'Arial, sans-serif';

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
    for (const glyph of word) {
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

// All geometry is in A4 points. The browser scales the same lines that the
// exporter writes as text, including when a section continues onto a new page.
export function layout(doc: Resume, measure: Measure) {
  const classic = doc.template === 'Classic',
    compact = doc.template === 'Compact';
  const pad = compact ? 32 : 43,
    body = compact ? 10 : 11,
    gap = compact ? 13 : 16,
    accent = accents[doc.accent];
  const ink = '#172433',
    sub = '#354554',
    usable = width - 2 * pad;
  const pages: Line[][] = [[]];
  let y = pad;
  const room = (space: number) => {
    if (y + space > height - pad) {
      pages.push([]);
      y = pad;
    }
  };
  function put(
    text: string,
    size: number,
    bold: boolean,
    color: string,
    x = pad,
    href?: string,
    rule?: number
  ) {
    pages[pages.length - 1].push({ text, size, bold, color, x, y, href, rule });
  }
  function rule() {
    put('', 0, false, accent, pad, undefined, usable);
    y += 7;
  }
  const headerWidth = usable - (doc.photo ? 86 : 0);
  function head(value: string, size: number, color: string, bold: boolean, href?: string) {
    for (const text of wrap(value, headerWidth, (v) => measure(v, size, bold))) {
      room(size * 1.24);
      put(
        text,
        size,
        bold,
        color,
        pad + (classic ? (headerWidth - measure(text, size, bold)) / 2 : 0),
        href
      );
      y += size * 1.24;
    }
  }
  if (doc.template === 'Modern') {
    rule();
    y += 4;
  }
  head(doc.name || 'Your name', compact ? 23 : 29, classic ? ink : accent, true);
  head(doc.role, compact ? 12 : 14, classic ? accent : ink, true);
  y += 5;
  head(
    [doc.email, doc.phone, doc.location].filter((v) => v.trim()).join('   |   '),
    10,
    sub,
    false
  );
  let x = 0;
  for (const link of [doc.website, doc.linkedin, doc.github].filter((l) => l.trim())) {
    const url = normalizeDestination(link) ?? undefined;
    for (const line of wrap(link.replace(/^https?:\/\//i, ''), headerWidth, (v) =>
      measure(v, 10, false)
    )) {
      const w = measure(line, 10, false);
      if (x && x + w > headerWidth) {
        x = 0;
        y += 14;
      }
      room(14);
      put(line, 10, false, accent, pad + x, url);
      x += w + 14;
    }
  }
  if (x) y += 14;
  if (doc.photo) y = Math.max(y, pad + 78);
  if (classic) {
    y += 6;
    rule();
  }
  const lines = (text: string, size = body, bold = false, indent = 0) =>
    wrap(text, usable - indent, (v) => measure(v, size, bold));
  function paragraph(value: string, bullets = false, href?: string) {
    const indent = bullets ? 12 : 0;
    for (const raw of value.split('\n')) {
      const text = bullets ? raw.replace(/^\s*[-•]\s+/, '') : raw;
      lines(text, body, false, indent).forEach((line, i) => {
        room(gap);
        if (bullets && !i) put('•', body, false, accent);
        put(line, body, false, href ? accent : sub, pad + indent, href);
        y += gap;
      });
    }
  }
  const sections = [{ heading: 'Summary', text: doc.summary, entries: [] }, ...doc.sections];
  for (const section of sections.filter(hasContent)) {
    y += compact ? 9 : 15;
    const heading = lines(classic ? section.heading : section.heading.toUpperCase(), 12, true);
    room(heading.length * 15 + 8 + gap * (section.text.trim() ? 1 : 3));
    for (const h of heading) {
      put(h, 12, true, accent);
      y += 15;
    }
    if (!classic) rule();
    else y += 3;
    paragraph(section.text);
    for (const entry of section.entries) {
      if (!Object.values(entry).some((v) => v.trim())) continue;
      const title = lines(
        [entry.title, entry.organization].filter((v) => v.trim()).join('  /  '),
        body + 1,
        true
      );
      const dates = entry.dates.trim();
      const dateWidth = measure(dates, 10, false);
      const inline =
        title.length === 1 && measure(title[0], body + 1, true) + dateWidth + 16 <= usable;
      const extra = dates && !inline ? lines(dates, 10) : [];
      room((title.length + extra.length + (entry.link || entry.description ? 1 : 0)) * gap);
      if (dates && inline) put(dates, 10, false, sub, width - pad - dateWidth);
      for (const t of title) {
        put(t, body + 1, true, ink);
        y += gap;
      }
      for (const t of extra) {
        put(t, 10, false, sub);
        y += gap;
      }
      if (entry.link) paragraph(entry.link, false, normalizeDestination(entry.link) ?? undefined);
      paragraph(entry.description, true);
      y += compact ? 3 : 6;
    }
  }
  return pages;
}

export function browserLayout(doc: Resume) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  return layout(doc, (text, size, bold) => {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + family(doc);
    return ctx.measureText(text).width;
  });
}
