'use client';
import { ToolHeader, ToolSurface } from '@/features/tools/surface';
import Link from 'next/link';
import { useState } from 'react';
import { RequestError } from '@/lib/http';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import QueryProvider from '@/components/layout/query-provider';
import { Icons } from '@/components/icons';
import {
  type Library,
  type Summary,
  type Workspace,
  eventRoot,
  categories,
  availability,
  accents,
  seats
} from '#shared/events';
import { useToolMember, type Member } from '../tools/member';
import { request, price, when, Cover, type Result, type Act } from './common';
import { Builder } from './builder';
import { Registration } from './registration';
import { Manage, Share } from './manage';
import { download } from '../studio/files';
import { calendarFile } from './calendar';
import { Scanner } from './scanner';
import s from './event.module.css';

type Props = { id?: string; scanner?: boolean };
export default function EventForge(props: Props) {
  return (
    <QueryProvider>
      <Shell {...props} />
    </QueryProvider>
  );
}
function Shell({ id, scanner }: Props) {
  const { member, failed, refresh } = useToolMember('mirror');
  return (
    <ToolSurface className={s.shell}>
      <ToolHeader
        id='eventforge'
        back={id ? { href: eventRoot, label: 'All events' } : undefined}
        subtitle={
          scanner ? 'Door check-in' : id ? 'Event details' : 'Registration, tickets and attendance'
        }
      >
        {member && id && (
          <Link className={s.link} href={eventRoot + '?mine=1'}>
            My events <Icons.arrowRight size={16} />
          </Link>
        )}
      </ToolHeader>
      {failed ? (
        <button onClick={() => void refresh()}>Retry account check</button>
      ) : member === undefined ? (
        <p>Checking account…</p>
      ) : id ? (
        <Detail key={id + member?.id} id={id} member={member} scanner={scanner} />
      ) : (
        <Hub key={member?.id} member={member} />
      )}
    </ToolSurface>
  );
}
function Hub({ member }: { member: Member | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const screen =
    member && params.has('create') ? 'build' : member && params.has('mine') ? 'mine' : 'discover';
  const search = params.get('q')?.slice(0, 72) ?? '';
  const category = params.get('category') ?? '',
    fee = params.get('fee') ?? '',
    period = params.get('period') ?? '',
    group = params.get('group') ?? '';
  const page = Math.max(0, Math.min(10000, Math.trunc(Number(params.get('page')) || 0)));
  function go(changes: Record<string, string>, replace = false) {
    const next = new URLSearchParams(params.toString());
    next.delete('page');
    for (const [key, value] of Object.entries(changes))
      if (value) next.set(key, value);
      else next.delete(key);
    window.history[replace ? 'replaceState' : 'pushState'](
      null,
      '',
      eventRoot + (next.size ? '?' + next : '')
    );
  }
  function until() {
    if (!period) return '';
    const end = new Date();
    end.setHours(24 * (period === 'today' ? 1 : 7), 0, 0, 0);
    return end.toISOString();
  }
  const mine = useQuery({
    queryKey: ['events', member?.id],
    queryFn: ({ signal }) => request<Library>('mine', member!.id, undefined, signal),
    enabled: !!member,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000
  });
  const directory = useQuery({
    queryKey: ['events-discover', search, category, fee, period, page],
    queryFn: ({ signal }) =>
      request<{ events: Summary[]; more: boolean }>(
        'discover?' +
          new URLSearchParams({
            page: String(page),
            search: search.trim(),
            category,
            fee,
            until: until()
          }),
        undefined,
        undefined,
        signal
      ),
    retry: false,
    refetchInterval: 30000,
    enabled: screen === 'discover'
  });
  if (screen === 'build' && member && mine.data)
    return (
      <Builder
        name={member.name}
        canCharge={mine.data.canCharge}
        cancel={() => go({ create: '' })}
        save={async (details) => {
          const { id } = await request<Result>('create', member.id, details);
          router.replace(eventRoot + '/' + id);
        }}
      />
    );
  const active = screen === 'mine' ? mine : directory;
  const rows =
    screen === 'mine'
      ? (mine.data?.events ?? [])
          .filter((e) => {
            const archived = ['Ended', 'Cancelled'].includes(availability(e));
            return group === 'past'
              ? archived
              : group === 'team'
                ? !!e.role && !archived
                : group === 'tickets'
                  ? !!e.status && !archived
                  : !archived;
          })
          .toSorted(
            (a, b) => (group === 'past' ? -1 : 1) * a.details.start.localeCompare(b.details.start)
          )
      : (directory.data?.events ?? []);
  const filtered = screen === 'mine' ? !!group : !!(category || search || fee || period);
  const reset = () => go({ q: '', fee: '', period: '', category: '', group: '' });
  if (screen === 'build' && !mine.isError && !mine.data) return <p>Preparing event builder…</p>;
  return (
    <>
      <div className={screen === 'mine' ? s.libraryHero : s.hero}>
        <div className={s.rings} />
        <div>
          <span className={s.kicker}>
            {screen === 'mine' ? 'Personal library' : 'Workshops · Meetups · Festivals'}
          </span>
          <h2>
            {screen === 'mine' ? (
              'My events & tickets'
            ) : (
              <>
                Find your next event.
                <br />
                <em>Or host one.</em>
              </>
            )}
          </h2>
          {screen !== 'mine' && (
            <p>Manage registrations, scan tickets at the door and issue attendance certificates.</p>
          )}
          {member ? (
            <button disabled={!mine.data} onClick={() => go({ create: '1' })}>
              <Icons.add size={18} />
              Create event
            </button>
          ) : (
            <Link className={s.cta} href={'/auth/sign-in?next=' + eventRoot}>
              Sign in to host <Icons.arrowRight size={17} />
            </Link>
          )}
        </div>
        <div className={s.stub} aria-hidden='true'>
          <span>EventForge</span>
          <Icons.qrCode size={68} />
          <strong>ADMIT ONE</strong>
          <i />
        </div>
      </div>
      {mine.isError && screen !== 'mine' && (
        <button onClick={() => void mine.refetch()}>Retry loading your account</button>
      )}
      <div className={s.filters}>
        <div className={s.tabs}>
          <button aria-pressed={screen === 'discover'} onClick={() => go({ mine: '', create: '' })}>
            Discover
          </button>
          {member && (
            <button aria-pressed={screen === 'mine'} onClick={() => go({ mine: '1', create: '' })}>
              My events &amp; tickets
            </button>
          )}
        </div>
        {screen === 'mine' ? (
          <select
            aria-label='Show my events'
            value={group}
            onChange={(e) => go({ group: e.target.value })}
          >
            <option value=''>All active</option>
            <option value='tickets'>My registrations</option>
            <option value='team'>Hosting &amp; staff</option>
            <option value='past'>Past &amp; cancelled</option>
          </select>
        ) : (
          <small>Times shown in {new Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
        )}
      </div>
      {screen === 'discover' && (
        <div className={s.toolbar}>
          <form
            key={search}
            className={s.search}
            onSubmit={(e) => {
              e.preventDefault();
              go({ q: String(new FormData(e.currentTarget).get('query')).trim() });
            }}
          >
            <input
              type='search'
              name='query'
              aria-label='Search events'
              defaultValue={search}
              placeholder='Event, host or venue'
              maxLength={72}
              onChange={(e) => {
                if (!e.target.value && search) go({ q: '' }, true);
              }}
            />
            <button className={s.primary} aria-label='Search'>
              <Icons.search size={18} />
            </button>
          </form>
          <select
            aria-label='Event category'
            value={category}
            onChange={(e) => go({ category: e.target.value })}
          >
            <option value=''>All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select aria-label='When' value={period} onChange={(e) => go({ period: e.target.value })}>
            <option value=''>Any date</option>
            <option value='today'>Today</option>
            <option value='week'>Next 7 days</option>
          </select>
          <select
            aria-label='Ticket price'
            value={fee}
            onChange={(e) => go({ fee: e.target.value })}
          >
            <option value=''>All prices</option>
            <option value='free'>Free</option>
            <option value='paid'>Paid</option>
          </select>
        </div>
      )}
      {filtered && (
        <div className={s.clear}>
          <span>
            {search && screen === 'discover' ? 'Results for “' + search + '”' : 'Filtered events'}
          </span>
          <button onClick={reset}>Clear filters</button>
        </div>
      )}
      {active.isError ? (
        <button onClick={() => void active.refetch()}>Unable to load events. Retry</button>
      ) : active.isPending ? (
        <p>Loading events…</p>
      ) : !rows.length ? (
        <div className={s.empty}>
          <Icons.calendar size={32} />
          <h3>
            {filtered
              ? 'No matching events'
              : screen === 'mine'
                ? 'No active events'
                : 'No upcoming public events'}
          </h3>
          <p>
            {filtered
              ? 'Try a different filter or clear your selection.'
              : screen === 'mine'
                ? 'Create an event or register for one to get started.'
                : 'You can also open a registration link from an organizer.'}
          </p>
        </div>
      ) : (
        <div className={s.cards}>
          {rows.map((e) => (
            <Link key={e.id} href={eventRoot + '/' + e.id} className={s.card} prefetch={false}>
              <div className={s.poster}>
                <Cover details={e.details} />
                <time dateTime={e.details.start}>
                  <b>{new Date(e.details.start).toLocaleString(undefined, { month: 'short' })}</b>
                  {new Date(e.details.start).getDate()}
                </time>
              </div>
              <div className={s.inner}>
                <div className={s.row}>
                  <span className={s.tag}>{e.details.category}</span>
                  <strong>{price(e.details.price)}</strong>
                </div>
                <h3>{e.details.title}</h3>
                <p>
                  <Icons.clock size={15} /> {when(e.details.start)}
                </p>
                <p>{e.details.venue}</p>
              </div>
              <div className={s.cardFoot}>
                <div>
                  <strong>{availability(e)}</strong>
                  {e.role ? ' · ' + e.role : ''}
                  {e.status && !['Ended', 'Cancelled'].includes(availability(e))
                    ? ' · ' + e.status
                    : availability(e) === 'Open'
                      ? ' · ' + seats(e) + ' left'
                      : ''}
                </div>
                <Icons.arrowRight size={18} />
              </div>
            </Link>
          ))}
        </div>
      )}
      {screen === 'discover' && (page > 0 || directory.data?.more) && (
        <div className={s.row}>
          <button disabled={!page} onClick={() => go({ page: String(page - 1) })}>
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button disabled={!directory.data?.more} onClick={() => go({ page: String(page + 1) })}>
            Next
          </button>
        </div>
      )}
    </>
  );
}
function Detail({ id, member, scanner }: { id: string; member: Member | null; scanner?: boolean }) {
  const [editing, edit] = useState(false);
  const q = useQuery({
    queryKey: ['event', id, member?.id],
    queryFn: async ({ signal, client, queryKey }) => {
      const previous = client.getQueryData<Workspace>(queryKey);
      const suffix = previous ? '?since=' + encodeURIComponent(previous.cursor) : '';
      const result = await request<Workspace | { unchanged: true }>(
        (member ? id : 'public/' + id) + suffix,
        member?.id,
        undefined,
        signal
      );
      return 'unchanged' in result ? previous! : result;
    },
    refetchInterval: (query) => (query.state.data?.role ? 5000 : 15000),
    retry: false,
    gcTime: 0
  });
  const e = q.data;
  if (
    q.isError &&
    !(editing && e && q.error instanceof RequestError && (!q.error.status || q.error.status >= 500))
  )
    return (
      <div className={s.panel}>
        <h2>{q.error.message}</h2>
        <button onClick={() => void q.refetch()}>Try again</button>
        <Link href={eventRoot}>Browse events</Link>
      </div>
    );
  if (!e) return <p>Loading event…</p>;
  const act: Act = async (data) => {
    try {
      return await request<Result>(id, member?.id, data);
    } finally {
      await q.refetch();
    }
  };
  if (scanner && !member)
    return (
      <Link className={s.cta} href={'/auth/sign-in?next=' + eventRoot + '/' + e.id + '/scan'}>
        Sign in as staff
      </Link>
    );
  if (scanner) return <Scanner event={e} act={act} now={q.dataUpdatedAt} />;
  if (editing && member && e.roster)
    return (
      <Builder
        entry={e}
        name={member.name}
        canCharge={!!e.canCharge}
        cancel={() => edit(false)}
        save={async (details, version) => {
          await act({ op: 'edit', details, version });
          edit(false);
        }}
      />
    );
  const d = e.details;
  return (
    <>
      <div className={s.layout}>
        <div className={s.card}>
          <Cover details={d} />
          <div className={s.inner}>
            <div className={s.row}>
              <strong>{d.category}</strong>
              <span className={s.badge} style={{ background: accents[d.theme] }}>
                {availability(e)}
              </span>
            </div>
            <h2 className={s.title}>{d.title}</h2>
            <p>Hosted by {d.host}</p>
            <hr />
            <strong>
              <Icons.calendar size={17} /> {when(d.start)} – {when(d.end)}
            </strong>
            <small>{new Intl.DateTimeFormat().resolvedOptions().timeZone}</small>
            <strong>{d.venue}</strong>
            {e.phase !== 'draft' && e.phase !== 'cancelled' && availability(e) !== 'Ended' && (
              <button
                className={s.calendar}
                onClick={() =>
                  download(
                    'event.ics',
                    new Blob([calendarFile(e, window.location.origin)], {
                      type: 'text/calendar;charset=utf-8'
                    })
                  )
                }
              >
                <Icons.calendar size={17} />
                Add to calendar
              </button>
            )}
            <p className={s.copy}>{d.description}</p>
            {d.contact && (
              <a className={s.link} href={'mailto:' + d.contact}>
                {d.contact}
              </a>
            )}
            <hr />
            <small>
              {e.phase === 'cancelled' ? (
                'This event was cancelled.'
              ) : (
                <>
                  Registration {q.dataUpdatedAt >= Date.parse(d.deadline) ? 'closed' : 'closes'}{' '}
                  {when(d.deadline)} · {seats(e)} of {d.capacity} places left
                </>
              )}
            </small>
          </div>
        </div>
        <div className={s.side}>
          {e.role && (
            <a className={s.link} href='#dashboard'>
              Jump to event dashboard ↓
            </a>
          )}
          {e.phase === 'draft' ? (
            <div className={s.panel}>
              <h2>Private draft</h2>
              <p>Review the preview and publish below to open registration.</p>
            </div>
          ) : (
            <Registration
              now={q.dataUpdatedAt}
              key={JSON.stringify([
                e.id,
                e.details.questions,
                e.details.price,
                e.ticket?.registered
              ])}
              event={e}
              act={act}
              member={member}
            />
          )}
          {e.phase !== 'draft' && e.phase !== 'cancelled' && <Share event={e} />}
        </div>
      </div>
      {e.role && <Manage now={q.dataUpdatedAt} event={e} act={act} edit={() => edit(true)} />}
    </>
  );
}
