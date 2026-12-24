import { escapeText, fold } from '#shared/content-lines';
import { eventRoot, type Summary } from '#shared/events';
const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
export function calendarFile(e: Summary, origin: string) {
  const d = e.details;
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//EventForge//Events//EN',
      'BEGIN:VEVENT',
      'UID:' + e.id + '@' + new URL(origin).hostname,
      'SEQUENCE:' + e.version,
      'DTSTAMP:' + stamp(new Date().toISOString()),
      'DTSTART:' + stamp(d.start),
      'DTEND:' + stamp(d.end),
      'SUMMARY:' + escapeText(d.title),
      'LOCATION:' + escapeText(d.venue),
      'DESCRIPTION:' + escapeText(d.host + '\n' + d.description),
      'URL:' + origin + eventRoot + '/' + e.id,
      'END:VEVENT',
      'END:VCALENDAR'
    ]
      .map(fold)
      .join('\r\n') + '\r\n'
  );
}
