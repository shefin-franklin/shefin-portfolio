import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { availability, issue, scanValue, seats, ticketPayload } from '#shared/events';
import { signInReturn } from '#shared/bookmarks';
import { workbook } from '../src/features/eventforge/excel.ts';

const date = (n) => new Date(60000 * n).toISOString();
const details = {
  title: 'Robotics',
  host: 'College',
  category: 'Workshop',
  contact: 'college@example.org',
  description: 'Hands-on workshop',
  venue: 'Lab',
  start: date(80),
  end: date(160),
  deadline: date(45),
  capacity: 2,
  waitlist: true,
  listed: true,
  certificates: true,
  price: 100,
  banner: '',
  theme: 'Lagoon',
  questions: []
};
test('Registration respects holds, waitlist bounds, deadlines, cancellation and the event schedule', () => {
  const event = { details, confirmed: 1, pending: 1, waiting: 0, phase: 'open' };
  assert.equal(issue(details), '');
  assert.ok(issue({ ...details, deadline: date(46) }));
  assert.ok(
    issue({ ...details, questions: [{ label: 'Track', choices: ['A', 'A'], required: true }] })
  );
  assert.equal(seats(event), 0);
  assert.equal(availability(event, 0), 'Waitlist');
  assert.equal(availability({ ...event, waiting: 500 }, 0), 'Full');
  assert.equal(availability({ ...event, pending: 0 }, 0), 'Open');
  assert.equal(availability(event, 45 * 60000), 'Registration closed');
  assert.equal(availability(event, 160 * 60000), 'Ended');
  assert.equal(availability({ ...event, phase: 'cancelled' }, 0), 'Cancelled');
});
test('A pass can be scanned for its own event or entered manually', () => {
  const id = randomUUID(),
    code = randomUUID();
  assert.equal(scanValue(id, ticketPayload(id, code)), code);
  assert.equal(scanValue(id, ticketPayload(randomUUID(), code)), '');
  assert.equal(scanValue(id, ' ' + code + ' '), code);
  assert.equal(scanValue(id, 'https://example.com'), '');
  const path = '/tools/eventforge/' + id + '/scan';
  assert.equal(signInReturn(path), path);
  assert.equal(signInReturn(path + '?next=//example.com'), '');
  assert.equal(signInReturn('/tools/eventforge/../../settings'), '');
});
test('Excel exports preserve user input as escaped text with no formula cells', () => {
  const archive = unzipSync(
    workbook([
      ['Name', 'Answer'],
      ['A & B', '=1+1</t>']
    ])
  );
  const xml = strFromU8(archive['xl/worksheets/sheet1.xml']);
  assert.match(xml, /A &amp; B/);
  assert.match(xml, /r="B2" t="inlineStr".*?=1\+1&lt;\/t&gt;/);
  assert.doesNotMatch(xml, /<f>/);
});

import { calendarFile } from '../src/features/eventforge/calendar.ts';
import { attendanceDate } from '#shared/events';
test('Calendar files use UTC, fold UTF-8 lines and cannot add fields through descriptions', () => {
  const id = randomUUID();
  const text = calendarFile(
    {
      id,
      version: 3,
      details: { ...details, description: 'A, B; C\r\nATTENDEE: ' + 'അ'.repeat(90) }
    },
    'https://example.org'
  );
  assert.match(text, /DTSTART:19700101T012000Z/);
  assert.ok(text.includes('UID:' + id + '@example.org'));
  assert.ok(!text.includes('\r\nATTENDEE:'));
  assert.ok(text.includes('A\\, B\\; C\\nATTENDEE:'));
  for (const l of text.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75);
  assert.equal(attendanceDate('2026-04-01T19:30:00Z', 'Asia/Kolkata'), '2026-04-02');
  assert.equal(attendanceDate('2026-04-01T19:30:00Z'), '2026-04-01');
  assert.ok(issue({ ...details, timeZone: 'Not/AZone' }));
  assert.ok(
    issue({
      ...details,
      questions: ['Department', 'department'].map((label) => ({
        label,
        required: true,
        choices: []
      }))
    })
  );
});
