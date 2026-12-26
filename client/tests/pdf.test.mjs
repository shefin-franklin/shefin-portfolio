import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName } from 'pdf-lib';
import { Sheet, publish } from '../src/features/studio/press.ts';

// A fixed half-em advance makes layout assertions independent of installed fonts.
const measure = { measureText: (text) => ({ width: text.length * 50 }) };

test('Fitted text respects both dimensions and keeps each line aligned', () => {
  const sheet = new Sheet(595, 842, measure);
  const value = 'Custom design and production for the annual conference';
  const height = sheet.text(value, 25, 100, 128, 10, {
    lines: 3,
    leading: 1.1,
    centerHeight: 22,
    align: 'right'
  });
  assert.ok(height <= 22);
  assert.equal(sheet.marks.map((m) => m.value).join(' '), value);
  assert.equal(sheet.marks.length, 2);
  for (const row of sheet.marks) {
    assert.ok(row.x >= 25 && row.y > 100 && row.y < 122);
    assert.ok(Math.abs(row.x + row.width - 153) < 0.01);
    assert.ok(row.size > 8);
  }
});

test('PDF export preserves sheet sizes, native text, vector codes and clickable verification areas', async () => {
  const url = 'https://example.org/verify/sample';
  const ticket = new Sheet(396, 664, measure);
  ticket.text('Entry pass', 20, 10, 300, 14);
  ticket.qr('eventforge:sample', 117, 450, 162);
  const certificate = new Sheet(842, 595, measure);
  certificate.text('Certificate', 60, 100, 722, 58, { align: 'center', font: 'serif' });
  certificate.qr(url, 668, 451, 90);
  certificate.link(668, 451, 90, 90, url);
  const file = await PDFDocument.load(await publish('Registration', [ticket, certificate]));
  assert.equal(file.getTitle(), 'Registration');
  assert.deepEqual(
    file.getPages().map((p) => p.getSize()),
    [
      { width: 396, height: 664 },
      { width: 842, height: 595 }
    ]
  );
  for (const page of file.getPages()) {
    const resources = page.node.Resources();
    assert.ok(resources.lookup(PDFName.of('Font')).keys().length > 0);
    assert.equal(resources.lookup(PDFName.of('XObject'))?.keys().length ?? 0, 0);
  }
  const annotation = file.getPage(1).node.Annots().lookup(0);
  assert.deepEqual(
    annotation
      .lookup(PDFName.of('Rect'))
      .asArray()
      .map((v) => v.asNumber()),
    [668, 54, 758, 144]
  );
  assert.equal(annotation.lookup(PDFName.of('A')).lookup(PDFName.of('URI')).decodeText(), url);
});
