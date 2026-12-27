import { text, tool, results, count, choice, check } from './core.ts';
const draft = text('Text', 'A small idea can grow. A good draft starts with one idea.');
const lines = text('One item per line', 'Kochi\nDelhi\nKochi\nChennai');
const words = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}’'-]*/gu) ?? [];
const rows = (s: string) => s.split(/\r?\n/);
export const writing = {
  'word-count': tool(
    'Word counter',
    'Count words, Unicode code points, lines and paragraphs.',
    [draft],
    ([s]) =>
      results({
        Words: words(s).length,
        Characters: Array.from(s).length,
        Lines: rows(s).length,
        Paragraphs: s.trim().split(/\n\s*\n/).length
      })
  ),
  'reading-time': tool(
    'Reading time',
    'Estimate silent reading and speech duration.',
    [draft, count('Reading words per minute', 220), count('Speaking words per minute', 135)],
    ([s, r, v]) =>
      results({
        'Reading seconds': Math.ceil((words(s).length * 60) / Number(r)),
        'Speaking seconds': Math.ceil((words(s).length * 60) / Number(v))
      })
  ),
  'word-frequency': tool(
    'Keyword frequency',
    'Rank the 50 most frequent words ignoring case.',
    [draft],
    ([s]) => {
      const m = new Map<string, number>();
      for (const w of words(s.toLowerCase())) m.set(w, (m.get(w) ?? 0) + 1);
      return (
        [...m]
          .toSorted((a, b) => b[1] - a[1])
          .slice(0, 50)
          .map(([w, k]) => k + ' × ' + w)
          .join('\n') || 'No words found.'
      );
    }
  ),
  'case-switch': tool(
    'Case converter',
    'Switch between upper, lower and capitalized words.',
    [draft, choice('Style', ['Uppercase', 'Lowercase', 'Capitalize words'])],
    ([s, m]) =>
      m === 'Uppercase'
        ? s.toUpperCase()
        : m === 'Lowercase'
          ? s.toLowerCase()
          : s.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase())
  ),
  'slug-maker': tool(
    'URL slug maker',
    'Turn a title into a lowercase, hyphenated Unicode slug.',
    [text('Title', 'A guide to Web Design!')],
    ([s]) =>
      s
        .normalize('NFC')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
        .replace(/^-|-$/g, '')
  ),
  'line-sort': tool(
    'Natural line sort',
    'Sort lines alphabetically with natural number ordering.',
    [lines, choice('Direction', ['Ascending', 'Descending'])],
    ([s, d]) => {
      const c = new Intl.Collator('en', { numeric: true });
      return rows(s)
        .toSorted((a, b) => c.compare(a, b) * (d === 'Ascending' ? 1 : -1))
        .join('\n');
    }
  ),
  'unique-lines': tool(
    'Remove duplicate lines',
    'Keep the first occurrence of each exact line.',
    [lines],
    ([s]) => [...new Set(rows(s))].join('\n')
  ),
  'number-lines': tool(
    'Line numbering',
    'Create a numbered list with a custom starting index.',
    [lines, count('Start at', 1)],
    ([s, k]) =>
      rows(s)
        .map((v, i) => Number(k) + i + '. ' + v)
        .join('\n')
  ),
  'clean-spacing': tool(
    'Whitespace cleaner',
    'Trim lines, collapse spaces and remove repeated blank lines.',
    [text('Draft', 'One   space.\n\n\n  Next paragraph.')],
    ([s]) =>
      rows(s)
        .map((v) => v.trim().replace(/\s+/g, ' '))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
  ),
  'find-replace': tool(
    'Literal find and replace',
    'Replace matching text without regular expressions.',
    [draft, text('Find', 'idea'), text('Replace with', 'plan')],
    ([s, a, b]) => {
      const parts = s.split(a);
      check(
        s.length + (parts.length - 1) * (b.length - a.length) <= 500000,
        'Replacement is too long.'
      );
      return parts.join(b);
    }
  ),
  initials: tool(
    'Name initials',
    'Extract capitalized initials from one name per line.',
    [text('Names', 'Maya Joseph\nAlex George')],
    ([s]) =>
      rows(s)
        .map((r) =>
          words(r)
            .map((w) => Array.from(w)[0].toUpperCase())
            .join('')
        )
        .join('\n')
  ),
  'extract-emails': tool(
    'Email list extractor',
    'Find unique email-like addresses in notes for review.',
    [text('Notes', 'Contact team@example.org or info@example.org')],
    ([s]) =>
      [...new Set(s.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi))].join('\n') || 'No matches.'
  ),
  'text-reverse': tool(
    'Grapheme reversal',
    'Reverse text while keeping emoji and combining marks together.',
    [text('Text', 'Hello 👋🏾')],
    ([s]) =>
      Array.from(new Intl.Segmenter().segment(s), (p) => p.segment)
        .toReversed()
        .join('')
  )
};
