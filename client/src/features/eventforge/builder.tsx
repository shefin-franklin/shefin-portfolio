import { useState } from 'react';
import { type Details, type Workspace, issue, categories, accents } from '#shared/events';
import { useTask } from '../studio/ui';
import { crop, accept } from '../artwork/crop';
import { EventCardContent } from './common';
import s from './event.module.css';

const date = (ms: number) => new Date(ms).toISOString();
function blank(name: string): Details {
  const start = new Date(Date.now() + 7 * 86400000);
  start.setHours(10, 0, 0, 0);
  return {
    host: name,
    contact: '',
    title: '',
    category: 'Workshop',
    description: '',
    venue: '',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    start: start.toISOString(),
    end: date(+start + 7200000),
    deadline: date(+start - 3600000),
    capacity: 100,
    waitlist: true,
    listed: false,
    certificates: true,
    price: 0,
    theme: 'Iris',
    banner: '',
    questions: []
  };
}
function local(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return date(+d - d.getTimezoneOffset() * 60000).slice(0, 16);
}
export function Builder({
  name,
  entry,
  template,
  canCharge,
  save,
  cancel
}: {
  name: string;
  entry?: Workspace;
  template?: Details;
  canCharge: boolean;
  save: (d: Details, version: number) => Promise<void>;
  cancel: () => void;
}) {
  const [draft, set] = useState(
    () =>
      entry?.details ??
      (template
        ? {
            ...template,
            listed: false,
            banner: '',
            start: '',
            end: '',
            deadline: '',
            price: canCharge ? template.price : 0,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
          }
        : blank(name))
  );
  const [version] = useState(entry?.version ?? 0);
  const { busy, run, status } = useTask();
  const patch = (p: Partial<Details>) => set((prev) => ({ ...prev, ...p }));
  const locked = Boolean(entry?.roster?.length),
    owner = !entry || entry.role === 'owner';
  const questions = draft.questions;
  const attended = entry?.roster?.some((g) => g.checked);
  const pending = entry?.roster?.some((g) => g.status === 'payment');
  const edit = (i: number, fields: Partial<Details['questions'][number]>) =>
    patch({ questions: questions.map((q, index) => (index === i ? { ...q, ...fields } : q)) });
  return (
    <form
      className={s.layout}
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          const d = {
            ...draft,
            questions: questions.map((q) => ({
              ...q,
              choices: q.choices.map((v) => v.trim()).filter(Boolean)
            }))
          };
          const error = issue(d);
          if (error) throw Error(error);
          await save(d, version);
        });
      }}
    >
      <fieldset className={s.panel} disabled={busy}>
        <div className={s.row}>
          <h2>{entry ? 'Edit event' : 'New event'}</h2>
          <button type='button' onClick={cancel}>
            Cancel
          </button>
        </div>
        {template && (
          <p>
            New private draft. Choose dates and review pricing. Bookings, team members and banner
            images stay with the original event.
          </p>
        )}
        {attended && (
          <small>
            Attendance has started. The title, host and start time are locked to preserve
            certificate details.
          </small>
        )}
        {pending && !attended && (
          <small>Start time is locked until payment reservations are resolved.</small>
        )}
        <label>
          Event title
          <input
            required
            minLength={2}
            maxLength={90}
            placeholder='Design systems workshop'
            disabled={attended}
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <div className={s.pair}>
          <label>
            Host or organization
            <input
              required
              maxLength={90}
              disabled={attended}
              value={draft.host}
              onChange={(e) => patch({ host: e.target.value })}
            />
          </label>
          <label>
            Category
            <select
              value={draft.category}
              onChange={(e) => patch({ category: e.target.value as Details['category'] })}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Description
          <textarea
            rows={4}
            required
            minLength={5}
            maxLength={2400}
            placeholder='What will participants learn or do?'
            value={draft.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        <label>
          Venue or public meeting details
          <input
            required
            maxLength={180}
            value={draft.venue}
            onChange={(e) => patch({ venue: e.target.value })}
          />
        </label>
        <label>
          Public contact email
          <input
            type='email'
            required={!!draft.price}
            maxLength={180}
            value={draft.contact}
            onChange={(e) => patch({ contact: e.target.value })}
          />
        </label>
        <h3>Schedule · {new Intl.DateTimeFormat().resolvedOptions().timeZone}</h3>
        {draft.certificates && (
          <small>Attendance certificates use the check-in date in {draft.timeZone ?? 'UTC'}.</small>
        )}
        <div className={s.pair}>
          {(['start', 'end', 'deadline'] as const).map((key, i) => (
            <label key={key}>
              {['Starts', 'Ends', 'Registration deadline'][i]}
              <input
                required
                type='datetime-local'
                disabled={key === 'start' && (attended || pending)}
                value={local(draft[key])}
                onChange={(e) =>
                  patch({ [key]: e.target.value ? new Date(e.target.value).toISOString() : '' })
                }
              />
            </label>
          ))}
          <label>
            Capacity
            <input
              type='number'
              min={1}
              max={1000}
              required
              value={draft.capacity || ''}
              onChange={(e) => patch({ capacity: +e.target.value })}
            />
          </label>
        </div>
        <label className={s.check}>
          <input
            type='checkbox'
            checked={!!draft.numbered}
            disabled={locked}
            onChange={(e) => patch({ numbered: e.target.checked, groupLimit: 1 })}
          />{' '}
          Numbered seating
        </label>
        <small>
          {draft.numbered
            ? 'Ten seats per row from the front. Waitlisted guests get one available seat. Turn off certificates to enable group passes.'
            : 'General admission. One ticket per account.'}
        </small>
        {draft.numbered && !draft.certificates && (
          <label>
            Seats per booking
            <select
              value={draft.groupLimit ?? 1}
              disabled={locked}
              onChange={(e) => patch({ groupLimit: +e.target.value })}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'Individual tickets' : 'Up to ' + n + ' · enter together'}
                </option>
              ))}
            </select>
          </label>
        )}
        {canCharge || draft.price ? (
          <>
            <label>
              Ticket price in INR (0 for free)
              <input
                disabled={!owner || locked}
                type='number'
                min={0}
                max={50000}
                step={1}
                value={draft.price || ''}
                placeholder='Free'
                onChange={(e) => patch({ price: +e.target.value })}
              />
            </label>
            <small>
              Razorpay payments go to the configured merchant. Close registration 35 minutes before
              the start. The merchant handles refunds in Razorpay.
            </small>
          </>
        ) : (
          <small>Free registration. Paid events require a configured Razorpay merchant.</small>
        )}
        {(['listed', 'waitlist', 'certificates'] as const).map((k, i) => (
          <label key={k} className={s.check}>
            <input
              type='checkbox'
              disabled={k === 'certificates' && locked}
              checked={draft[k]}
              onChange={(e) =>
                patch({ [k]: e.target.checked, ...(k === 'certificates' ? { groupLimit: 1 } : {}) })
              }
            />
            {
              [
                'List in public discovery when published',
                'Offer a waitlist when full',
                'Issue attendance certificates at check-in'
              ][i]
            }
          </label>
        ))}
        <h3>Registration questions</h3>
        <small>Name and account email are included. Avoid asking for sensitive information.</small>
        {locked && (
          <small>
            Seating, questions, fee and certificate settings are locked while registrations exist.
          </small>
        )}
        {questions.map((q, i) => (
          <fieldset key={i} disabled={locked} className={s.inset}>
            <label>
              Question {i + 1}
              <input
                required
                maxLength={90}
                value={q.label}
                onChange={(e) => edit(i, { label: e.target.value })}
              />
            </label>
            <label>
              Choices, one per line
              <textarea
                maxLength={510}
                placeholder='Leave blank for a text answer'
                value={q.choices.join('\n')}
                onChange={(e) => edit(i, { choices: e.target.value.split('\n') })}
              />
            </label>
            <div className={s.row}>
              <label className={s.check}>
                <input
                  type='checkbox'
                  checked={q.required}
                  onChange={(e) => edit(i, { required: e.target.checked })}
                />
                Required
              </label>
              <button
                type='button'
                onClick={() => patch({ questions: questions.filter((_, index) => index !== i) })}
              >
                Remove question
              </button>
            </div>
          </fieldset>
        ))}
        <button
          type='button'
          disabled={locked || questions.length >= 6}
          onClick={() =>
            patch({ questions: [...questions, { label: '', required: false, choices: [] }] })
          }
        >
          + Add question
        </button>
        <h3>Branding</h3>
        <div className={s.actions}>
          {Object.entries(accents).map(([theme, color]) => (
            <button
              key={theme}
              type='button'
              aria-pressed={draft.theme === theme}
              onClick={() => patch({ theme: theme as Details['theme'] })}
            >
              <i style={{ background: color }} />
              {theme}
            </button>
          ))}
        </div>
        {owner && (
          <>
            <label>
              Cover image · 3 to 1 crop, up to 2 MB
              <input
                type='file'
                accept={accept}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file)
                    void run(async () => {
                      try {
                        patch({ banner: await crop(file, 'banner') });
                      } catch {
                        throw Error('Use a JPEG, WebP or PNG under 2 MB.');
                      }
                    });
                }}
              />
            </label>
            {draft.banner && (
              <button type='button' onClick={() => patch({ banner: '' })}>
                Remove cover
              </button>
            )}
          </>
        )}
        {status}
        <button className={s.primary}>{entry ? 'Save changes' : 'Save draft'}</button>
      </fieldset>
      <div className={s.previewSide}>
        <strong>Event preview</strong>
        <div className={s.card}>
          <EventCardContent details={draft} preview />
        </div>
        <p>
          Share the event link after publishing. Unlisted events are accessible to anyone with the
          link.
        </p>
      </div>
    </form>
  );
}
