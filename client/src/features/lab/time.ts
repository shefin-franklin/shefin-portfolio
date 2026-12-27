import { tool, calc, text, n, pos, count, results, check } from './core.ts';
const day = 86400000,
  start = text('Start date (YYYY-MM-DD)', '2026-01-01'),
  end = text('End date (YYYY-MM-DD)', '2026-02-01');
function date(v: string) {
  const ms = Date.parse(v + 'T00:00:00Z');
  check(
    /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(ms) && iso(ms) === v,
    'Use a real date in YYYY-MM-DD format.'
  );
  return ms;
}
function iso(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}
function days(a: string, b: string) {
  const d = (date(b) - date(a)) / day;
  check(d >= 0, 'End must follow start.');
  return d;
}
function clock(v: string) {
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Use 24-hour HH:MM time.');
  return Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
}
const hour = text('Start time (HH:MM)', '09:00'),
  finish = text('End time (HH:MM)', '17:30');
const duration = (a: string, b: string) => (clock(b) - clock(a) + 1440) % 1440;
export const time = {
  'date-distance': tool(
    'Date difference',
    'Find elapsed calendar days and whole weeks.',
    [start, end],
    ([a, b]) => results({ Days: days(a, b), 'Full weeks': Math.floor(days(a, b) / 7) })
  ),
  'date-shift': tool(
    'Date offset',
    'Move a calendar date forward or backward by whole days.',
    [start, n('Days to add', 45, -100000, 100000, true)],
    ([a, d]) => {
      const ms = date(a) + Number(d) * day;
      check(
        new Date(ms).getUTCFullYear() >= 0 && new Date(ms).getUTCFullYear() <= 9999,
        'Date outside supported years.'
      );
      return iso(ms);
    }
  ),
  workdays: tool(
    'Weekday count',
    'Count Monday to Friday inclusive of both dates, ignoring holidays.',
    [start, end],
    ([a, b]) => {
      const k = days(a, b) + 1,
        first = new Date(date(a)).getUTCDay();
      let work = Math.floor(k / 7) * 5;
      for (let i = 0; i < k % 7; i++) if (((first + i) % 7) % 6) work++;
      return results({ Weekdays: work, 'Weekend days': k - work });
    }
  ),
  'year-progress': tool(
    'Year progress',
    'Calculate day number and days remaining, including leap years.',
    [start],
    ([a]) => {
      const y = a.slice(0, 4);
      return results({
        'Day of year': days(y + '-01-01', a) + 1,
        'Days left': days(a, y + '-12-31')
      });
    }
  ),
  'calendar-day': tool(
    'Weekday finder',
    'Find the day of the week for a historical or future date.',
    [start],
    ([a]) => new Date(date(a)).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })
  ),
  'unix-time': tool(
    'Unix timestamp reader',
    'Convert epoch seconds to UTC and local time.',
    [n('Unix seconds', 1700000000, -2208988800, 253402300799, true)],
    ([v]) => {
      const d = new Date(Number(v) * 1000);
      return results({ UTC: d.toISOString(), Local: d.toLocaleString() });
    }
  ),
  'shift-hours': tool(
    'Shift duration',
    'Subtract breaks from a shift shorter than 24 hours, including overnight shifts.',
    [hour, finish, n('Unpaid minutes', 30, 0, 1439, true)],
    ([a, b, m]) => {
      const k = duration(a, b) - Number(m);
      check(k >= 0, 'Break exceeds shift.');
      return results({ 'Paid minutes': k, 'Decimal hours': k / 60 });
    }
  ),
  'clock-zone': tool(
    'UTC offset converter',
    'Compare two fixed offsets without daylight saving adjustments.',
    [hour, n('Source offset (hours)', 5.5, -12, 14), n('Target offset (hours)', -4, -12, 14)],
    ([a, b, c]) => {
      const m = clock(a) + Math.round((Number(c) - Number(b)) * 60);
      return results({
        'Target time': new Date(m * 60000).toISOString().slice(11, 16),
        'Day shift': Math.floor(m / 1440)
      });
    }
  ),
  'study-blocks': calc(
    'Study block planner',
    'Fit complete focus sessions with breaks between them.',
    [count('Available minutes', 180), count('Focus minutes', 25), count('Break minutes', 5)],
    (m, f, b) => {
      const k = Math.floor((m + b) / (f + b));
      return {
        Sessions: k,
        'Focused minutes': k * f,
        'Unused minutes': m - k * f - Math.max(k - 1, 0) * b
      };
    }
  ),
  'reading-plan': calc(
    'Reading schedule',
    'Set a daily page target to finish a book.',
    [count('Pages remaining', 240), count('Reading days', 14), pos('Minutes per page', 2)],
    (p, d, m) => ({ 'Pages per day': Math.ceil(p / d), 'Minutes per day': Math.ceil(p / d) * m })
  ),
  playback: calc(
    'Playback speed',
    'Estimate viewing time for a lecture or podcast.',
    [pos('Original minutes', 90), n('Playback speed', 1.5, 0.1, 10)],
    (m, s) => ({ 'Viewing minutes': m / s, 'Minutes saved': m - m / s })
  ),
  'meeting-cost': calc(
    'Meeting cost',
    'Estimate team time and cost at a blended hourly rate.',
    [count('Participants', 6), pos('Minutes', 45), pos('Hourly rate per person', 500)],
    (k, m, r) => ({ 'Person-hours': (k * m) / 60, Cost: (k * m * r) / 60 })
  ),
  'running-pace': calc(
    'Running pace',
    'Calculate speed and average minutes per kilometre.',
    [pos('Kilometres', 5), pos('Elapsed minutes', 28)],
    (d, m) => ({ 'Minutes per km': m / d, 'Speed (km/h)': (60 * d) / m })
  )
};
