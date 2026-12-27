import { seatNames, admissions } from '#shared/events';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/icons';
import { eventRoot, type Workspace, type Ticket, seats } from '#shared/events';
import { useTask } from '../studio/ui';
import { type Act, Code, when, price } from './common';
import { download, toBlob } from '../studio/files';
import { qr } from '../studio/qr';
import s from './event.module.css';

export function Share({ event: e }: { event: Workspace }) {
  const url = window.location.origin + eventRoot + '/' + e.id;
  const { busy, run, status } = useTask();
  return (
    <details className={s.share}>
      <summary>Share event</summary>
      <div className={s.stack}>
        <Code text={url} />
        <a href={url}>{url}</a>
        <div className={s.actions}>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  return 'Link copied.';
                } catch {
                  return 'Select the event link above to copy it.';
                }
              })
            }
          >
            Copy link
          </button>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                download('registration.png', await toBlob(qr(url, 900)));
              })
            }
          >
            Save QR
          </button>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const { poster } = await import('./exports');
                await poster(e, url);
              })
            }
          >
            Download event poster
          </button>
        </div>
        {status}
      </div>
    </details>
  );
}
function rosterStatus(g: Ticket) {
  return g.checked ? 'checked in' : g.status;
}
export function Manage({
  event: e,
  act,
  edit,
  now
}: {
  now: number;
  event: Workspace;
  act: Act;
  edit: () => void;
}) {
  const router = useRouter();
  const { busy, run, status, clear } = useTask();
  const [email, setEmail] = useState(''),
    [role, assign] = useState('volunteer');
  const [query, search] = useState(''),
    [filter, select] = useState('all');
  const [sort, setSort] = useState('original');
  const staff = e.role === 'owner' || e.role === 'organizer';
  const active =
    e.phase !== 'cancelled' && (e.phase === 'draft' || now < Date.parse(e.details.end));
  const list = e.roster ?? [];
  const reviews = list.flatMap((g) => (g.review ? [g.review] : []));
  const matched = list.filter(
    (g) =>
      (filter === 'all' || filter === rosterStatus(g)) &&
      [g.name, g.email, g.places ? seatNames(g) : '']
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  );
  if (sort === 'name') matched.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'newest') matched.sort((a, b) => b.registered.localeCompare(a.registered));
  if (sort === 'seat')
    matched.sort((a, b) => (a.places?.[0] ?? Infinity) - (b.places?.[0] ?? Infinity));
  const send = (op: string, warning?: string) => {
    if (warning && !confirm(warning)) return;
    void run(async () => {
      const result = await act({ op, version: e.version });
      if (op === 'delete') router.replace(eventRoot);
      return result.message;
    });
  };
  function team(email: string, role: string) {
    void run(async () => {
      const result = await act({ op: 'team', email, role, version: e.version });
      setEmail('');
      return result.message;
    });
  }
  const percent = e.confirmed ? Math.round((e.checked * 100) / e.confirmed) : 0;
  return (
    <fieldset id='dashboard' className={s.manager} disabled={busy}>
      <div className={s.row}>
        <h2>Event dashboard</h2>
        <small>{e.role} · Refreshes every 5 seconds</small>
      </div>
      <div className={s.stats}>
        {['Confirmed', 'Checked in', 'Waitlist', 'Awaiting payment', 'Available'].map((name, i) => (
          <div key={name}>
            <strong>{[e.confirmed, e.checked, e.waiting, e.pending, seats(e)][i]}</strong>
            <span>{name}</span>
          </div>
        ))}
      </div>
      <div className={s.row}>
        <strong>Attendance · {percent}%</strong>
        <span>{e.confirmed - e.checked} yet to arrive</span>
      </div>
      <progress max={100} value={percent} aria-label='Attendance' />
      {staff && list.length > 0 && (
        <details className={s.share}>
          <summary>Registration and check-in activity</summary>
          <div className={s.stack}>
            <div className={s.row}>
              <span>Capacity reserved</span>
              <strong>{Math.round((100 * (e.confirmed + e.pending)) / e.details.capacity)}%</strong>
            </div>
            <div className={s.row}>
              <span>Registrations in the last 24 hours</span>
              <strong>
                {list.filter((g) => Date.parse(g.registered) >= now - 86400000).length}
              </strong>
            </div>
            <div className={s.row}>
              <span>Arrivals in the last 15 minutes</span>
              <strong>
                {list
                  .filter((g) => g.checked && Date.parse(g.checked) >= now - 900000)
                  .reduce((total, g) => total + admissions(g), 0)}
              </strong>
            </div>
            {e.details.certificates && (
              <div className={s.row}>
                <span>Active certificates</span>
                <strong>{list.filter((g) => g.certificate).length}</strong>
              </div>
            )}
            {e.details.price > 0 && (
              <div className={s.row}>
                <span>Paid tickets before fees and refunds</span>
                <strong>{e.confirmed ? price(e.confirmed * e.details.price) : '₹0'}</strong>
              </div>
            )}
          </div>
        </details>
      )}
      <div className={s.actions}>
        {active && e.phase !== 'draft' && (
          <a className={s.cta} href={eventRoot + '/' + e.id + '/scan'}>
            <Icons.qrCode size={18} />
            Open scanner
          </a>
        )}
        {e.role === 'owner' && active && e.phase !== 'draft' && (
          <a className={s.cta} href={'/tools/formforge?event=' + e.id}>
            Create feedback form
          </a>
        )}
        {staff && active && (
          <>
            <button
              onClick={() => {
                clear();
                edit();
                window.scrollTo(0, 0);
              }}
            >
              Edit event
            </button>
            {e.phase === 'open' ? (
              <button onClick={() => send('pause')}>Pause registration</button>
            ) : (
              <button
                className={s.primary}
                onClick={() =>
                  send(
                    'publish',
                    e.details.listed
                      ? 'Publish this event in public discovery?'
                      : 'Open registration to anyone with the event link?'
                  )
                }
              >
                {e.phase === 'paused' ? 'Resume registration' : 'Publish event'}
              </button>
            )}
            {e.role === 'owner' &&
              (e.phase === 'draft' ? (
                <button onClick={() => send('delete', 'Permanently delete this draft?')}>
                  Delete draft
                </button>
              ) : (
                <button
                  onClick={() =>
                    send(
                      'cancel',
                      'Cancel the event and invalidate all tickets? This is permanent. Any paid registrations must be refunded manually in Razorpay.'
                    )
                  }
                >
                  Cancel event
                </button>
              ))}
          </>
        )}
      </div>
      {status}
      {staff && (
        <>
          <small>
            {e.mail
              ? 'Confirmation and reminder emails enabled.'
              : 'Mail delivery is not configured. Attendees can retrieve tickets in My events.'}{' '}
            {e.mailFailures ? e.mailFailures + ' undelivered notifications.' : ''}
          </small>
          {e.role === 'owner' && (active || !!e.team?.length) && (
            <details className={s.share}>
              <summary>Manage team · {e.team?.length}</summary>
              <div className={s.stack}>
                <p>
                  Use the email of an existing verified account. Organizers can edit events and view
                  participant details. Volunteers can check in guests and see totals.
                </p>
                {e.team?.map((t) => (
                  <div className={s.row} key={t.email}>
                    <span>
                      {t.email} · {t.role}
                    </span>
                    <button onClick={() => team(t.email, 'remove')}>Remove access</button>
                  </div>
                ))}
                {active && (
                  <>
                    <div className={s.pair}>
                      <label>
                        Account email
                        <input
                          type='email'
                          value={email}
                          onChange={(ev) => setEmail(ev.target.value)}
                        />
                      </label>
                      <label>
                        Team role
                        <select value={role} onChange={(ev) => assign(ev.target.value)}>
                          <option value='volunteer'>Volunteer</option>
                          <option value='organizer'>Organizer</option>
                        </select>
                      </label>
                    </div>
                    <button disabled={!email.trim()} onClick={() => team(email.trim(), role)}>
                      Assign role
                    </button>
                  </>
                )}
              </div>
            </details>
          )}
          <div className={s.row}>
            <h3>Bookings · {matched.length}</h3>
            <div className={s.actions}>
              <button
                disabled={!matched.some((g) => g.status === 'confirmed' && !g.checked)}
                onClick={() =>
                  void run(async () => {
                    const { doorList } = await import('./exports');
                    await doorList(e, matched);
                  })
                }
              >
                Door list PDF
              </button>
              {(['Excel', 'PDF'] as const).map((format) => (
                <button
                  key={format}
                  disabled={!matched.length}
                  onClick={() =>
                    void run(async () => {
                      const { report } = await import('./exports');
                      await report(e, matched, format);
                    })
                  }
                >
                  <Icons.download size={16} />
                  {format}
                </button>
              ))}
            </div>
          </div>
          <div className={s.pair}>
            <input
              type='search'
              aria-label='Find participant'
              placeholder='Search name, email or seat'
              value={query}
              onChange={(ev) => search(ev.target.value)}
            />
            <select
              aria-label='Filter participants'
              value={filter}
              onChange={(ev) => select(ev.target.value)}
            >
              {['all', 'confirmed', 'checked in', 'waiting', 'payment'].map((v, i) => (
                <option value={v} key={v}>
                  {
                    [
                      'All registrations',
                      'Not checked in',
                      'Checked in',
                      'Waitlisted',
                      'Awaiting payment'
                    ][i]
                  }
                </option>
              ))}
            </select>
          </div>
          <label>
            Sort bookings
            <select value={sort} onChange={(ev) => setSort(ev.target.value)}>
              <option value='original'>Default order</option>
              <option value='name'>Name A–Z</option>
              <option value='seat'>Seat number</option>
              <option value='newest'>Newest registration</option>
            </select>
          </label>
          <small>
            The door list includes only confirmed bookings awaiting entry and omits email addresses.
            PDF summarizes the filtered roster. Excel includes answers and feedback. Keep these
            files private.
          </small>
          <div className={s.roster}>
            {matched.map((g) => (
              <details key={g.registered + g.email}>
                <summary>
                  {g.name} · {rosterStatus(g)}
                  {g.places && ' · Seats ' + seatNames(g)}
                </summary>
                <div className={s.stack}>
                  <p>
                    {g.email} · Registered {when(g.registered)}
                  </p>
                  {g.checked && <p>Checked in {when(g.checked)}</p>}
                  {g.paymentId && <p>Razorpay link ID · {g.paymentId}</p>}
                  {g.answers.map((a, i) => (
                    <p key={i}>
                      {e.details.questions[i]?.label} · {a || '—'}
                    </p>
                  ))}
                  {g.review && (
                    <p>
                      Feedback · {g.review.rating}/5 · {g.review.comment}
                    </p>
                  )}
                  {g.certificate && (
                    <div className={s.actions}>
                      <button
                        onClick={() =>
                          void run(async () => {
                            const { certificatePdf } = await import('./exports');
                            await certificatePdf(e, g);
                          })
                        }
                      >
                        Save certificate
                      </button>
                      <button
                        onClick={() => {
                          if (
                            confirm('Revoke this certificate and disable verification permanently?')
                          )
                            void run(
                              async () =>
                                (await act({ op: 'revoke', certificate: g.certificate })).message
                            );
                        }}
                      >
                        Revoke certificate
                      </button>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
          <div className={s.row}>
            <h3>Feedback · {reviews.length}</h3>
            <strong>
              {reviews.length
                ? (reviews.reduce((n, r) => n + r.rating, 0) / reviews.length).toFixed(1) + ' / 5'
                : 'No ratings yet'}
            </strong>
          </div>
          {reviews.length > 0 && (
            <div className={s.scores}>
              {[5, 4, 3, 2, 1].map((n) => {
                const count = reviews.filter((r) => r.rating === n).length;
                return (
                  <div className={s.row} key={n}>
                    <span>{n} ★</span>
                    <progress value={count} max={reviews.length} aria-label={n + ' stars'} />
                    <span>{count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
