import { useState } from 'react';
import { Seating } from './seating';
import { seatLabel, seatNames, admissions } from '#shared/events';
import Link from 'next/link';
import { eventRoot, availability, type Workspace, ticketPayload } from '#shared/events';
import { type Member } from '../tools/member';
import { type Act, Code, price, when } from './common';
import { useTask } from '../studio/ui';
import s from './event.module.css';

export function Registration({
  event: e,
  member,
  now,
  act
}: {
  now: number;
  event: Workspace;
  member: Member | null;
  act: Act;
}) {
  const g = e.ticket,
    d = e.details;
  const { busy, status, run } = useTask();

  const [rating, rate] = useState(g?.review?.rating ?? 5);
  const [comment, write] = useState(g?.review?.comment ?? '');
  const [answers, answer] = useState<string[]>(g?.answers ?? []);
  const [editing, edit] = useState(false);
  const canEdit = !!g && !g.checked && now < Date.parse(d.deadline);
  const state = availability(e, now);
  const [choice, select] = useState<number[]>(g?.places ?? []);
  const taken = new Set(e.occupied);
  for (const n of g?.places ?? []) taken.delete(n);
  const numbered = d.numbered && (g ? g.status !== 'waiting' : state === 'Open');
  const limit = g ? admissions(g) : (d.groupLimit ?? 1);
  const valid =
    choice.length > 0 &&
    choice.length <= limit &&
    (!g || choice.length === limit) &&
    choice.every((n) => !taken.has(n) && n <= d.capacity);
  const total = price(
    d.price * (g ? admissions(g) : numbered && choice.length ? choice.length : 1)
  );
  function pick(n: number) {
    select((old) => {
      const current = old.filter((v) => !taken.has(v) && v <= d.capacity);
      return limit === 1
        ? [n]
        : current.includes(n)
          ? current.filter((v) => v !== n)
          : [...current, n];
    });
  }
  const next = eventRoot + '/' + e.id;
  if (e.phase === 'cancelled')
    return (
      <div className={s.panel}>
        <h2>Event cancelled</h2>
        <p>Tickets are no longer valid. Contact the organizer about refunds.</p>
      </div>
    );
  if (g && (!editing || !canEdit))
    return (
      <fieldset className={s.panel} disabled={busy}>
        <div className={s.row}>
          <h2>
            {g.checked
              ? 'Checked in'
              : g.status === 'waiting'
                ? 'Waiting list'
                : g.status === 'payment'
                  ? 'Seat reserved'
                  : 'Your ticket'}
          </h2>
          <span>{total}</span>
        </div>
        <strong>
          {g.name}
          {g.places && ' · Admit ' + admissions(g) + ' · ' + seatNames(g)}
        </strong>
        <small>
          {when(d.start)} · {d.venue}
        </small>
        {g.status === 'waiting' && now >= Date.parse(d.deadline) && (
          <p>Registration closed before a place became available.</p>
        )}
        {g.status === 'waiting' && now < Date.parse(d.deadline) && (
          <p>
            Position {g.position}. If a place opens before registration closes, your status here
            will update automatically.
            {d.price > 0 && ' You will have 30 minutes to pay once promoted.'}
          </p>
        )}
        {g.status === 'payment' && (
          <>
            <p>
              Pay by {when(new Date(g.until!).toISOString())}. Only a verified payment activates
              your ticket.
            </p>
            {g.payUrl ? (
              <>
                {now < g.until! ? (
                  <a className={s.cta} href={g.payUrl} target='_blank' rel='noreferrer'>
                    Continue to Razorpay ↗
                  </a>
                ) : (
                  <p>The checkout period ended. Check payment to confirm the final status.</p>
                )}
                <button
                  onClick={() => void run(async () => (await act({ op: 'refresh' })).message)}
                >
                  Check payment
                </button>
              </>
            ) : now >= g.until! - 16 * 60000 ? (
              <p>Checkout can no longer start. Withdraw to release this seat.</p>
            ) : (
              <button
                className={s.primary}
                onClick={() =>
                  void run(async () => {
                    const result = await act({ op: 'checkout' });
                    if (result.url) window.location.assign(result.url);
                  })
                }
              >
                Pay {total} with Razorpay
              </button>
            )}
            <small>
              Start checkout within the first 14 minutes of your hold. Expired seats return to the
              queue after verification.
            </small>
          </>
        )}
        {g.code && state === 'Ended' && (
          <p>The event has ended. This ticket is no longer valid for entry.</p>
        )}
        {g.code && state !== 'Ended' && (
          <>
            <Code text={ticketPayload(e.id, g.code)} />
            <code>{g.code}</code>
            <button
              onClick={() =>
                void run(async () => {
                  const { ticketPdf } = await import('./exports');
                  await ticketPdf(e, g);
                })
              }
            >
              Download ticket PDF
            </button>
            <small>
              {g.checked
                ? 'Admitted on ' + when(g.checked)
                : 'Keep this code private. It can only be used once.'}
            </small>
          </>
        )}
        {canEdit && (
          <button
            onClick={() => {
              select(g.places ?? []);
              answer(g.answers);
              edit(true);
            }}
          >
            Edit registration
          </button>
        )}
        {g.code && !g.checked && state !== 'Ended' && (
          <details className={s.share}>
            <summary>Replace ticket code</summary>
            <div className={s.stack}>
              <p>
                Lost your ticket or shared it by mistake? Replacing it invalidates every earlier
                copy.
              </p>
              <button
                onClick={() => {
                  if (confirm('Invalidate the current ticket and issue a new code?'))
                    void run(async () => (await act({ op: 'replacePass', code: g.code })).message);
                }}
              >
                Issue new code
              </button>
            </div>
          </details>
        )}
        {g.certificate && (
          <>
            <button
              className={s.primary}
              onClick={() =>
                void run(async () => {
                  const { certificatePdf } = await import('./exports');
                  await certificatePdf(e, g);
                })
              }
            >
              Download certificate
            </button>
            <Link className={s.link} href={'/tools/certificates/verify/' + g.certificate}>
              Verify certificate →
            </Link>
          </>
        )}
        {g.checked && (
          <>
            <hr />
            <h3>Event feedback</h3>
            <label>
              Rating
              <select value={rating} onChange={(ev) => rate(+ev.target.value)}>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </label>
            <label>
              Comment for the organizers
              <input maxLength={400} value={comment} onChange={(ev) => write(ev.target.value)} />
            </label>
            <button
              onClick={() =>
                void run(async () => (await act({ op: 'review', rating, comment })).message)
              }
            >
              {g.review ? 'Update feedback' : 'Send feedback'}
            </button>
          </>
        )}
        {!g.checked && !g.paymentId && !g.payUrl && now < Date.parse(d.start) && (
          <button
            onClick={() => {
              if (confirm('Leave this event and release your place?'))
                void run(async () => (await act({ op: 'withdraw' })).message);
            }}
          >
            Withdraw registration
          </button>
        )}
        {status}
      </fieldset>
    );
  if (!g && !['Waitlist', 'Open'].includes(state))
    return (
      <div className={s.panel}>
        <h2>{state}</h2>
        <p>Registration is unavailable.</p>
      </div>
    );
  if (!member)
    return (
      <div className={s.panel}>
        <h2>{price(d.price)}</h2>
        <p>Sign in to register, save your ticket and access your certificates.</p>
        <Link className={s.cta} href={'/auth/sign-in?next=' + next}>
          Sign in to register
        </Link>
      </div>
    );
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const name = new FormData(ev.currentTarget).get('name');
        void run(async () => {
          const result = await act({
            op: g ? 'updateRegistration' : 'register',
            version: e.version,
            name,
            answers: d.questions.map((_, i) => answers[i] ?? ''),
            places: numbered ? choice : undefined,
            consent: true
          });
          edit(false);
          return result.message;
        });
      }}
    >
      <fieldset className={s.panel} disabled={busy}>
        <div className={s.row}>
          <h2>{g ? 'Edit registration' : state === 'Open' ? 'Register' : 'Join waitlist'}</h2>
          <strong>
            {price(d.price)}
            {d.price > 0 && limit > 1 ? ' / seat' : ''}
          </strong>
        </div>
        {numbered && (
          <Seating
            capacity={d.capacity}
            paid={d.price > 0}
            taken={taken}
            selected={choice.filter((n) => !taken.has(n) && n <= d.capacity)}
            limit={limit}
            select={pick}
          />
        )}
        {numbered && choice.some((n) => taken.has(n) || n > d.capacity) && (
          <p role='alert'>A selected seat is no longer available. Choose again.</p>
        )}
        {numbered && g && limit > 1 && <small>Keep {limit} seats when editing your booking.</small>}
        <label>
          Participant name
          <input required name='name' maxLength={90} defaultValue={g?.name ?? member.name} />
        </label>
        <small>{e.address}</small>
        {d.questions.map((q, i) => {
          const props = {
            value: answers[i] ?? '',
            required: q.required,
            onChange: (event: { target: { value: string } }) => {
              const next = answers.slice();
              next[i] = event.target.value;
              answer(next);
            }
          };
          return (
            <label key={i}>
              {q.label}
              {q.required ? ' *' : ''}
              {q.choices.length ? (
                <select {...props}>
                  <option value=''>Select an option</option>
                  {q.choices.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : (
                <input {...props} maxLength={180} />
              )}
            </label>
          );
        })}
        <div className={s.inset}>
          <strong>{d.title}</strong>
          <small>
            {when(d.start)} · {d.venue}
          </small>
          <div className={s.row}>
            <span>
              {g?.status === 'waiting' || (!g && state === 'Waitlist')
                ? 'Waitlist · no seat reserved'
                : numbered
                  ? choice.length
                    ? 'Seats · ' + choice.map(seatLabel).join(', ')
                    : 'Select a seat'
                  : '1 × General admission'}
            </span>
            <b>{total}</b>
          </div>
          {!!d.price && (
            <small>
              {g?.paymentId ? 'Payment received.' : 'Only a verified payment confirms admission.'}{' '}
              Contact the host for refunds.
            </small>
          )}
        </div>
        {g?.code && (
          <small>Saving replaces your QR code. Download the updated ticket after saving.</small>
        )}
        {g && (
          <button type='button' onClick={() => edit(false)}>
            Cancel changes
          </button>
        )}
        <label className={s.check}>
          <input type='checkbox' required />I agree to share these details with the event organizers
          and receive event emails.
          {d.certificates
            ? ' Anyone with my certificate link can verify my name and attendance.'
            : ''}
        </label>
        <button className={s.primary} disabled={numbered && !valid}>
          {g
            ? 'Save registration'
            : state === 'Waitlist'
              ? 'Join waitlist'
              : d.price
                ? 'Reserve a place'
                : 'Register now'}
        </button>
        {status}
      </fieldset>
    </form>
  );
}
