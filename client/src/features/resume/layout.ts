import { wrap } from '../studio/wrap.ts';
import { accents, hasContent, type Resume } from '#shared/resume';
import { normalizeDestination } from '#shared/short-links';

export { wrap };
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
  thickness?: number;
};
export type Measure = (text: string, size: number, bold: boolean) => number;
export const family = (doc: Resume) =>
  doc.template === 'Classic' ? '"Times New Roman", serif' : 'Arial, sans-serif';

// All geometry is in A4 points. The browser scales the same lines that the
// exporter writes as text, including when a section continues onto a new page.
export function layout(doc: Resume, measure: Measure) {
  const classic = doc.template === 'Classic',
    compact = doc.template === 'Compact';
  const pad = compact ? 32 : 43,
    body = compact ? 10 : classic ? 11.5 : 10.75,
    gap = compact ? 13 : 15.5,
    accent = accents[doc.accent];
  const ink = '#172433',
    sub = '#354554',
    usable = width - 2 * pad;
  const pages: Line[][] = [[]];
  let y = pad;
  const room = (space: number) => {
    if (y + space > height - pad - 12) {
      pages.push([]);
      y = pad;
      const number = String(pages.length).padStart(2, '0');
      const name = wrap(doc.name, usable - 48, (v) => measure(v, 9, true))[0];
      if (name) put(name, 9, true, ink);
      put(number, 9, true, accent, width - pad - measure(number, 9, true));
      y += 18;
      rule(pad, usable, 0.7, accent);
      y += 13;
    }
  };
  function put(text: string, size: number, bold: boolean, color: string, x = pad, href?: string) {
    pages[pages.length - 1].push({ text, size, bold, color, x, y, href });
  }
  function rule(x: number, length: number, thickness: number, color: string, offset = 0) {
    if (length > 0)
      pages[pages.length - 1].push({
        text: '',
        size: 0,
        bold: false,
        x,
        y: y + offset,
        rule: length,
        thickness,
        color
      });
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
    rule(pad, 48, 3.5, accent);
    y += 12;
  }
  head(doc.name || 'Your name', compact ? 24 : classic ? 32 : 31, ink, true);
  head(doc.role, compact ? 11.5 : 14, accent, true);
  y += 5;
  head([doc.email, doc.phone, doc.location].filter((v) => v.trim()).join(' · '), 10, sub, false);
  const links: { text: string; w: number; href?: string }[] = [];
  let used = 0;
  function flushLinks() {
    if (!links.length) return;
    room(14);
    let x = pad + (classic ? (headerWidth - used) / 2 : 0);
    for (const link of links) {
      put(link.text, 10, false, accent, x, link.href);
      x += link.w + 14;
    }
    y += 14;
    links.length = 0;
    used = 0;
  }
  for (const link of [doc.website, doc.linkedin, doc.github].filter((v) => v.trim())) {
    const href = normalizeDestination(link) ?? undefined;
    for (const text of wrap(link.replace(/^https?:\/\//i, ''), headerWidth, (v) =>
      measure(v, 10, false)
    )) {
      const w = measure(text, 10, false);
      if (used && used + w + 14 > headerWidth) flushLinks();
      links.push({ text, w, href });
      used += w + (used ? 14 : 0);
    }
  }
  flushLinks();
  if (doc.photo) y = Math.max(y, pad + 78);
  y += compact ? 4 : 8;
  rule(pad, usable, classic ? 1 : 0.7, classic ? accent : '#c9d4d8');
  if (classic) rule(pad, usable, 0.5, accent, 3);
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
    const headingSize = classic ? 14 : compact ? 10 : 11;
    const heading = lines(
      classic ? section.heading : section.heading.toUpperCase(),
      headingSize,
      true
    );
    const entries = section.entries
      .filter((entry) => Object.values(entry).some((v) => v.trim()))
      .map((entry) => {
        const title = lines(
          [entry.title, entry.organization].filter((v) => v.trim()).join('  ·  '),
          body + 1,
          true
        );
        const dates = entry.dates.trim();
        const dateWidth = measure(dates, 10, false);
        const inline =
          title.length === 1 && measure(title[0], body + 1, true) + dateWidth + 16 <= usable;
        const extra = dates && !inline ? lines(dates, 10) : [];
        const required =
          (title.length + extra.length + (entry.link || entry.description ? 1 : 0)) * gap;
        return { entry, title, dates, dateWidth, inline, extra, required };
      });
    y += compact ? 9 : 15;
    room(
      heading.length * (headingSize + 3) +
        5 +
        (section.text.trim() ? gap : (entries[0]?.required ?? gap))
    );
    for (const h of heading) {
      const w = measure(h, headingSize, true);
      const x = classic ? pad + (usable - w) / 2 : pad;
      if (classic) rule(pad, x - pad - 12, 0.55, '#aab7be', headingSize * 0.6);
      rule(x + w + 12, width - pad - x - w - 12, 0.55, '#c4cfd6', headingSize * 0.6);
      put(h, headingSize, true, accent, x);
      y += headingSize + 3;
    }
    y += 4;
    paragraph(section.text);
    if (section.text.trim() && entries.length) y += 5;
    for (const { entry, title, dates, dateWidth, inline, extra, required } of entries) {
      room(required);

      for (const t of title) {
        put(t, body + 1, true, ink);
        if (dates && inline) put(dates, 10, false, sub, width - pad - dateWidth);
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
