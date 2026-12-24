'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import QueryProvider from '@/components/layout/query-provider';
import { Icons } from '@/components/icons';
import {
  type Library,
  type Summary,
  type Workspace,
  eventRoot,
  availability,
  accents,
  seats
} from '#shared/events';
import { useToolMember, type Member } from '../tools/member';
import { request, price, when, Cover, type Result, type Act } from './common';
import { Builder } from './builder';
import { Registration } from './registration';
import { Manage, Share } from './manage';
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
    <main className={s.shell}>
      <Link className={s.back} href={id ? eventRoot : '/tools'}>
        ← {id ? 'All events' : 'All tools'}
      </Link>
      <div className={s.header}>
        <div className={s.brand}>
          <span>
            <Icons.calendar size={26} />
          </span>
          <h1>EventForge</h1>
        </div>
        {member && id && (
          <Link className={s.link} href={eventRoot + '?mine=1'}>
            My events <Icons.arrowRight size={16} />
          </Link>
        )}
      </div>
      {failed ? (
        <button onClick={() => void refresh()}>Retry account check</button>
      ) : member === undefined ? (
        <p>Checking account…</p>
      ) : id ? (
        <Detail key={id + member?.id} id={id} member={member} scanner={scanner} />
      ) : (
        <Hub key={member?.id} member={member} />
      )}
    </main>
  );
}
function Hub({ member }: { member: Member | null }) {
  const router = useRouter();
  const [screen, go] = useState(() =>
    member &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('mine')
      ? 'mine'
      : 'discover'
  );
  const [search, setSearch] = useState(''),
    [term, submit] = useState(''),
    [page, jump] = useState(0);
  const mine = useQuery({
    queryKey: ['events', member?.id],
    queryFn: ({ signal }) => request<Library>('mine', member!.id, undefined, signal),
    enabled: !!member,
    retry: false,
    gcTime: 0,
    refetchInterval: 30000
  });
  const directory = useQuery({
    queryKey: ['events-discover', term, page],
    queryFn: ({ signal }) =>
      request<{ events: Summary[]; more: boolean }>(
        'discover?page=' + page + '&search=' + encodeURIComponent(term),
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
        cancel={() => go('mine')}
        save={async (details) => {
          const { id } = await request<Result>('create', member.id, details);
          router.push(eventRoot + '/' + id);
        }}
      />
    );
  const active = screen === 'mine' ? mine : directory;
  const rows = active.data?.events ?? [];
  return (
    <>
      <div className={s.hero}>
        <div className={s.rings} />
        <div>
          <span className={s.kicker}>Workshops · Meetups · Festivals</span>
          <h2>
            Find your next event.
            <br />
            Or host one.
          </h2>
          <p>Take registrations, scan tickets at the door and issue attendance certificates.</p>
          {member ? (
            <button disabled={!mine.data} onClick={() => go('build')}>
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
        <div className={s.actions}>
          <button aria-pressed={screen === 'discover'} onClick={() => go('discover')}>
            Discover
          </button>
          {member && (
            <button aria-pressed={screen === 'mine'} onClick={() => go('mine')}>
              My events & tickets
            </button>
          )}
        </div>
        {screen === 'discover' && (
          <form
            className={s.search}
            onSubmit={(e) => {
              e.preventDefault();
              submit(search.trim());
              jump(0);
            }}
          >
            <input
              type='search'
              placeholder='Event, host or venue'
              maxLength={72}
              aria-label='Search events'
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value) {
                  submit('');
                  jump(0);
                }
              }}
            />
            <button>
              <Icons.search size={17} />
              Search
            </button>
          </form>
        )}
      </div>
      {active.isError ? (
        <button onClick={() => void active.refetch()}>Unable to load events. Retry</button>
      ) : active.isPending ? (
        <p>Loading events…</p>
      ) : !rows.length ? (
        <div className={s.empty}>
          <Icons.calendar size={32} />
          <h3>
            {screen === 'mine'
              ? 'Your events and tickets will appear here'
              : term
                ? 'No matching events'
                : 'No upcoming public events'}
          </h3>
          <p>
            {screen === 'mine'
              ? 'Create an event or register for one to get started.'
              : 'You can also open a registration link from an organizer.'}
          </p>
        </div>
      ) : (
        <div className={s.cards}>
          {rows.map((e) => (
            <Link key={e.id} href={eventRoot + '/' + e.id} className={s.card} prefetch={false}>
              <Cover details={e.details} />
              <div className={s.inner}>
                <div className={s.row}>
                  <span>{e.details.category}</span>
                  <strong>{price(e.details.price)}</strong>
                </div>
                <h3>{e.details.title}</h3>
                <p>
                  {when(e.details.start)} · {e.details.venue}
                </p>
                <div className={s.row}>
                  <strong>{e.role || e.status || availability(e)}</strong>
                  <Icons.arrowRight size={18} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      {screen === 'discover' && (page > 0 || directory.data?.more) && (
        <div className={s.row}>
          <button disabled={!page} onClick={() => jump(page - 1)}>
            Previous
          </button>
          <span>Page {page + 1}</span>
          <button disabled={!directory.data?.more} onClick={() => jump(page + 1)}>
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
  if (q.isError)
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
      void q.refetch();
    }
  };
  if (scanner) return <Scanner event={e} act={act} />;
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
            <p className={s.copy}>{d.description}</p>
            {d.contact && (
              <a className={s.link} href={'mailto:' + d.contact}>
                {d.contact}
              </a>
            )}
            <hr />
            <small>
              Registration closes {when(d.deadline)} · {seats(e)} of {d.capacity} places left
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
              key={e.version}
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
