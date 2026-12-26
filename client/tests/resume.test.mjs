import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { resumeIssue, templates } from '#shared/resume';
import {
  blankEntry,
  cleanInput,
  empty,
  sample,
  keywords,
  resumeText,
  review,
  restore,
  move
} from '../src/features/resume/model.ts';
import { height, width, layout, wrap } from '../src/features/resume/layout.ts';
import { buildPdf } from '../src/features/resume/pdf.ts';

test('ResumeForge keeps incomplete backups local and validates before export', () => {
  assert.deepEqual(restore(JSON.stringify(empty)), empty);
  assert.equal(cleanInput('Design\tand\nresearch\u202e'), 'Design and\nresearch');
  assert.match(resumeIssue(empty), /name/);
  assert.match(resumeIssue({ ...empty, name: 'A' }), /summary/);
  assert.equal(resumeIssue(sample), '');
  assert.match(resumeIssue({ ...sample, email: 'invalid' }), /email/);
  assert.match(resumeIssue({ ...sample, website: 'javascript:alert(1)' }), /HTTPS/);
  for (const extra of [
    { job: 'private' },
    { version: 2 },
    { photo: 'https://example.org/photo' },
    { name: '\u202e' },
    { sections: Array(13).fill(empty.sections[0]) }
  ]) {
    assert.throws(() => restore(JSON.stringify({ ...sample, ...extra })));
  }
  const entries = [{ ...blankEntry, organization: 'School' }];
  assert.match(
    resumeIssue({ ...sample, sections: [{ heading: 'Education', text: '', entries }] }),
    /title/
  );
});
test('Reordering preserves originals, omits empty sections and checks distinct job terms', () => {
  const doc = { ...sample, sections: move([...sample.sections, ...empty.sections], 1, -1) };
  assert.equal(sample.sections[0].heading, 'Experience');
  assert.equal(doc.sections[0].heading, 'Education');
  assert.doesNotMatch(resumeText(doc), /Certifications/);
  assert.deepEqual(keywords(doc, 'Figma and FIGMA, Node.js, C++, CSS.'), {
    found: ['figma', 'css'],
    missing: ['node.js', 'c++']
  });
  assert.ok(review(doc).every(([ok]) => ok));
});
const measure = (t, size) => t.length * size * 0.55;

test('All templates wrap long words and export multiple A4 pages with link annotations and fonts', async () => {
  assert.deepEqual(
    wrap('abcdefgh ij', 4, (t) => t.length),
    ['abcd', 'efgh', 'ij']
  );
  for (const template of templates) {
    const doc = {
      ...sample,
      template,
      website: 'example.org/(portfolio)',
      sections: [
        {
          heading: 'Experience',
          text: '',
          entries: Array.from({ length: 8 }, (_, i) => ({
            ...blankEntry,
            title: 'Role ' + i,
            description: 'Long achievement. '.repeat(60) + 'x'.repeat(200)
          }))
        }
      ]
    };
    const pages = layout(doc, measure);
    assert.ok(pages.length > 1);
    for (const [i, page] of pages.entries()) {
      if (i > 0) {
        assert.equal(page[0].text, doc.name);
        assert.equal(page[1].text, String(i + 1).padStart(2, '0'));
      }
      for (const line of page.filter((l) => l.rule)) {
        assert.ok(line.thickness > 0);
        assert.ok(line.x + line.rule <= width - 30);
      }
    }
    assert.equal(pages.flat().filter((line) => line.text.startsWith('Role ')).length, 8);
    for (const page of pages) {
      assert.ok(page.some((l) => l.text));
      for (const line of page) {
        assert.ok(line.y + line.size <= height - 30);
        assert.ok(line.x >= 30 && line.x + measure(line.text, line.size) <= width - 30);
      }
    }
    const pdf = await PDFDocument.load(await buildPdf(doc, pages));
    assert.equal(pdf.getPageCount(), pages.length);
    assert.deepEqual(pdf.getPage(0).getSize(), { width, height });
    assert.equal(pdf.getPage(0).node.Annots().size(), 1);
    assert.ok(pdf.getPage(0).node.Resources().toString().includes('/Font'));
  }
});
test('ResumeForge recognizes short technical terms and rejects punctuation-only phone numbers', () => {
  assert.deepEqual(keywords({ ...empty, summary: 'UI UX C#' }, 'UI UX C# ML'), {
    found: ['ui', 'ux', 'c#'],
    missing: ['ml']
  });
  assert.match(resumeIssue({ ...sample, phone: '(---)' }), /phone/);
});

test('Long names wrap without separating combining characters or emoji', () => {
  const word = 'e\u0301👩‍💻e\u0301';
  assert.deepEqual(
    wrap(word, 1, (t) => t.length),
    ['e\u0301', '👩‍💻', 'e\u0301']
  );
});
