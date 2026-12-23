'use client';

import { LoadingRing, LoadingStatus } from '@/components/loading-ring';
import { useImperativeHandle, useRef, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useQueryOption } from '@/hooks/use-query-option';
import { requestMessage, RequestError } from '@/lib/http';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { authPaths, type Application } from '@/lib/applications';
import { Showcase } from '@/components/showcase/showcase';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { ProfileAvatar } from '@/features/artwork/avatar';
import { ArtworkControls } from '@/features/artwork/controls';
import { Banner } from '@/features/artwork/banner';
import { PalettePicker } from '@/features/artwork/palette-picker';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { normalizeDestination } from '#shared/short-links';
import { accountRequest, type Profile } from './api';
import dynamic from 'next/dynamic';
import { readUsername } from '@/features/bio/username';
import { AccountUsername } from './username';
import { Overview } from './overview';
import s from './account.module.css';

const Security = dynamic(() => import('./security').then((m) => m.Security), {
  loading: () => <LoadingStatus>Loading security settings…</LoadingStatus>
});

const panels = ['Profile', 'Overview', 'Security', 'Devices'] as const;
const symbols = [Icons.user, Icons.dashboard, Icons.lock, Icons.laptop];

const editableFields = [
  'name',
  'bio',
  'photo',
  'logo',
  'logoColor',
  'palette',
  'banner',
  'background',
  'website',
  'newsletter'
] as const;
function differs(next: Profile, saved: Profile) {
  return editableFields.some((key) => next[key] !== saved[key]);
}
type LeaveHandler = React.MouseEventHandler<HTMLAnchorElement>;

export function Account({ application }: { application?: Application }) {
  const { api, base } = authPaths(application);
  const client = useQueryClient();
  const guard = useRef<LeaveHandler>(null);
  const [recovery, setRecovery] = useState<string[]>();
  const [changing, setChanging] = useState(false);
  const [deleted, setDeleted] = useState<{ pending: boolean }>();
  const suspended = changing || !!recovery || !!deleted;
  const me = useQuery({
    queryKey: ['account', api, 'me'],
    queryFn: ({ signal }) => accountRequest<Profile>(api + '/me', 'GET', undefined, signal),
    enabled: !suspended,
    staleTime: 0,
    gcTime: 0,
    retry: false
  });
  const refresh = () => void client.invalidateQueries({ queryKey: ['account', api] });
  const login = base + '/sign-in' + (application ? '' : '?next=/auth/account');
  const signIn = () => window.location.replace(login);
  // Activating an authenticator invalidates even this session. Keep the one-time
  // recovery codes in this view until the user has had a chance to save them.
  useLiveUpdates(
    suspended || !me.data ? null : api + '/me/updates' + (application ? '' : '?tool=overview'),
    (topics) => {
      if (topics.has('bio')) void client.invalidateQueries({ queryKey: ['username'] });
      if (topics.has('identity')) refresh();
      else if (topics.has('links') || topics.has('qr') || topics.has('bookmarks'))
        void client.invalidateQueries({ queryKey: ['account', api, 'overview'] });
    },
    undefined,
    refresh
  );
  const redirecting =
    !suspended && me.error instanceof RequestError && [401, 403].includes(me.error.status);
  useEffect(() => {
    if (redirecting) window.location.replace(login);
  }, [login, redirecting]);
  return (
    <Showcase auth onBack={(event) => guard.current?.(event)}>
      <main className={s.page}>
        {deleted ? (
          <div className={s.recovery} role='status'>
            <h1>Account deleted</h1>
            <p>
              Your {application?.name ?? 'portfolio'} account has been deleted. You’ve been signed
              out on all devices.
            </p>
            {deleted.pending && <p>Some data is still being removed. We’ll retry automatically.</p>}
            <Button onClick={() => window.location.replace('/')}>Back to home</Button>
          </div>
        ) : recovery ? (
          <div className={s.recovery}>
            <h1>Save your recovery codes</h1>
            <p>
              Save these single-use codes somewhere private. Previous codes no longer work. You
              won’t see this list again.
            </p>
            <pre>{recovery.join('\n')}</pre>
            <p>All sessions have ended. Use your next authenticator code when you sign in.</p>
            <Button onClick={signIn}>I saved my codes. Sign in</Button>
          </div>
        ) : redirecting ? (
          <LoadingStatus>Redirecting to sign in…</LoadingStatus>
        ) : me.data ? (
          <Workspace
            guard={guard}
            key={me.data.member}
            profile={me.data}
            onDeleted={(result) => {
              setDeleted(result);
              client.removeQueries({ queryKey: ['account', api] });
            }}
            application={application}
            refresh={refresh}
            setChanging={setChanging}
            setRecovery={setRecovery}
            changing={changing}
          />
        ) : me.isPending ? (
          <LoadingStatus>Loading account…</LoadingStatus>
        ) : null}
        {!suspended && !redirecting && me.isError && (
          <p role='alert'>
            {requestMessage(me.error, 'Could not load profile.')}{' '}
            <Button variant='outline' onClick={refresh}>
              Try again
            </Button>
          </p>
        )}
      </main>
    </Showcase>
  );
}

function Workspace({
  guard,
  profile,
  onDeleted,
  application,
  refresh,
  setChanging,
  setRecovery,
  changing
}: {
  guard: React.RefObject<LeaveHandler | null>;
  profile: Profile;
  onDeleted: (result: { pending: boolean }) => void;
  application?: Application;
  refresh: () => void;
  setChanging: (value: boolean) => void;
  setRecovery: (codes: string[]) => void;
  changing: boolean;
}) {
  const { api, base } = authPaths(application);
  const [requestedPanel, setPanel] = useQueryOption('panel');
  const defaultPanel = 'Profile';
  const username = useQuery({
    queryKey: ['username', profile.member],
    enabled: !application,
    queryFn: ({ signal }) => readUsername(profile.member, signal),
    retry: false,
    staleTime: 0,
    gcTime: 0
  });
  const panel =
    panels.find(
      (name) => (!application || name !== 'Overview') && name.toLowerCase() === requestedPanel
    ) ?? defaultPanel;
  const [draft, setDraft] = useState<Profile>();
  const [operation, setOperation] = useState<'save' | 'logout' | 'artwork' | null>(null);
  const busy = operation !== null;
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const client = useQueryClient();
  const bannerOptions = useRef<HTMLDivElement>(null);
  const fields = draft && differs(draft, profile) ? draft : profile;
  const leaving = useRef(false);
  const changed = fields !== profile;
  const conflict = changed && fields.revision !== profile.revision && operation !== 'save';
  const invalidSite = !!fields.website.trim() && !normalizeDestination(fields.website);
  const blocked = busy || changing;
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);
  function leave(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (blocked || (changed && !window.confirm('Discard unsaved profile changes and leave?'))) {
      event.preventDefault();
      // A cancelled link must not start the document-level navigation loader.
      event.stopPropagation();
    }
  }
  useImperativeHandle(guard, () => leave);
  function edit(change: Partial<Profile>) {
    setMessage('');
    setError('');
    // Reverting the last edit should allow subsequent live updates through.
    const next = { ...fields, ...change };
    setDraft(differs(next, profile) ? next : undefined);
  }
  function reset() {
    setDraft(undefined);
    setMessage('');
    setError('');
  }
  async function save() {
    if (blocked || invalidSite || conflict || !changed || fields.name.trim().length < 2) return;
    setOperation('save');
    setError('');
    setMessage('');
    const {
      name,
      bio,
      website,
      photo,
      logo,
      logoColor,
      palette,
      banner,
      background,
      revision,
      newsletter
    } = fields;
    try {
      const saved = await accountRequest<{ revision: string; name: string }>(api + '/me', 'PATCH', {
        name,
        bio,
        website,
        photo,
        logo,
        logoColor,
        palette,
        banner,
        background,
        revision,
        newsletter
      });
      client.setQueryData(['account', api, 'me'], { ...fields, ...saved });
      if (!application) void client.invalidateQueries({ queryKey: ['tool-session'] });
      setDraft(undefined);
      setMessage('Profile saved.');
      refresh();
    } catch (e) {
      setError(requestMessage(e, 'Could not save your profile.'));
      refresh();
    } finally {
      setOperation(null);
    }
  }
  async function logout() {
    if (changed && !window.confirm('Discard your unsaved profile changes and sign out?')) return;
    setOperation('logout');
    try {
      await accountRequest(api + '/logout', 'POST');
      leaving.current = true;
      setDraft(undefined);
      window.location.replace(base + '/sign-in');
    } catch (e) {
      setError(requestMessage(e, 'Could not sign out.'));
      setOperation(null);
    }
  }
  return (
    <>
      <div className={s.heading}>
        <h1>My account</h1>
        <Button variant='outline' disabled={blocked} onClick={logout}>
          {operation === 'logout' ? <LoadingRing /> : <Icons.logout />} Sign out
        </Button>
      </div>
      <div className={s.layout}>
        <aside className={s.sidebar}>
          <div className={s.identity}>
            <div className={s.banner}>
              <Banner
                palette={fields.palette}
                banner={fields.banner}
                background={fields.background}
              />
              {panel === 'Profile' && (
                <Button
                  type='button'
                  size='icon'
                  variant='outline'
                  disabled={blocked}
                  className={s.editBanner}
                  aria-label='Edit banner'
                  title='Edit banner'
                  onClick={() => {
                    const options = bannerOptions.current;
                    options?.scrollIntoView({ block: 'center' });
                    options?.focus({ preventScroll: true });
                  }}
                >
                  <Icons.edit />
                </Button>
              )}
            </div>
            <ProfileAvatar person={fields} className={s.avatar} />
            <h2>{fields.name.trim() || profile.name}</h2>
            {username.data?.handle && <div className={s.handle}>@{username.data.handle}</div>}
            <p>{profile.email}</p>
            <div className={s.meta}>
              {application?.name ?? profile.teamRole}
              {profile.createdAt &&
                ' · Joined ' +
                  new Date(profile.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    year: 'numeric'
                  })}
            </div>
          </div>
          {!application && (
            <div className={s.tools}>
              <h2>My tools</h2>
              <Link onClickCapture={leave} href='/link-in-bio'>
                <Icons.user />
                My link page
                <Icons.arrowRight />
              </Link>
              <Link onClickCapture={leave} href='/url-shortener?library=1'>
                <Icons.link />
                My links
                <Icons.arrowRight />
              </Link>
              <Link onClickCapture={leave} href='/qr?library=1'>
                <Icons.qrCode />
                My QR codes
                <Icons.arrowRight />
              </Link>
              {profile.admin && (
                <Link onClickCapture={leave} href='/admin'>
                  <Icons.dashboard />
                  Admin dashboard
                  <Icons.arrowRight />
                </Link>
              )}
            </div>
          )}
        </aside>
        <div className={s.panel}>
          <div className={s.tabs} role='group' aria-label='Account settings'>
            {panels.map((name, i) => {
              if (application && name === 'Overview') return null;
              const Icon = symbols[i];
              return (
                <button
                  key={name}
                  aria-pressed={panel === name}
                  disabled={blocked}
                  onClick={() => {
                    setPanel(name === defaultPanel ? null : name.toLowerCase(), true);
                    setError('');
                    setMessage('');
                  }}
                  className={buttonVariants({ variant: panel === name ? 'secondary' : 'ghost' })}
                >
                  <Icon />
                  {name}
                </button>
              );
            })}
          </div>
          {panel === 'Overview' ? (
            <Overview member={profile.member} leave={leave} />
          ) : panel === 'Profile' ? (
            <>
              {!application &&
                (username.data ? (
                  <AccountUsername
                    member={profile.member}
                    state={username.data}
                    disabled={blocked}
                  />
                ) : username.isError ? (
                  <p role='alert'>
                    Could not load username.{' '}
                    <Button variant='outline' onClick={() => void username.refetch()}>
                      Retry
                    </Button>
                  </p>
                ) : (
                  <LoadingStatus>Loading username…</LoadingStatus>
                ))}
              <form
                className={s.profile}
                onSubmit={(event) => {
                  event.preventDefault();
                  void save();
                }}
              >
                <div>
                  <h2>Profile details</h2>
                  <p>
                    Changes here only affect your account. Your public link page is edited
                    separately.
                  </p>
                </div>
                <fieldset disabled={busy} className={s.form}>
                  <PalettePicker value={fields.palette} onChange={(palette) => edit({ palette })} />
                  <ArtworkControls
                    bannerRef={bannerOptions}
                    value={fields}
                    update={edit}
                    setBusy={(active) => setOperation(active ? 'artwork' : null)}
                  />
                  <div className={s.names}>
                    <label htmlFor='account-name'>
                      Full name
                      <Input
                        id='account-name'
                        autoComplete='name'
                        required
                        minLength={2}
                        maxLength={50}
                        value={fields.name}
                        onChange={(e) => edit({ name: e.target.value })}
                      />
                    </label>
                    <label htmlFor='account-email'>
                      <span>
                        Email <small>{profile.verified ? 'Verified' : 'Unverified'}</small>
                      </span>
                      <Input id='account-email' type='email' readOnly value={profile.email} />
                    </label>
                  </div>
                  <label htmlFor='bio'>
                    <span>
                      Bio <small>{fields.bio.length} / 160</small>
                    </span>
                    <Textarea
                      id='bio'
                      placeholder='A little about you'
                      rows={3}
                      maxLength={160}
                      value={fields.bio}
                      onChange={(e) => edit({ bio: e.target.value })}
                    />
                  </label>
                  <label htmlFor='website'>
                    Website
                    <Input
                      id='website'
                      inputMode='url'
                      autoCapitalize='none'
                      autoComplete='url'
                      placeholder='https://example.com'
                      maxLength={512}
                      value={fields.website}
                      aria-invalid={invalidSite}
                      onChange={(e) => edit({ website: e.target.value })}
                    />
                  </label>
                  {invalidSite && (
                    <p role='alert'>
                      Enter a public HTTPS website without credentials or a custom port.
                    </p>
                  )}
                  {!application && (
                    <div className={s.newsletter}>
                      <input
                        id='newsletter'
                        type='checkbox'
                        checked={!!fields.newsletter}
                        onChange={(e) => edit({ newsletter: e.target.checked })}
                      />
                      <label htmlFor='newsletter'>Email me new posts and projects</label>
                    </div>
                  )}
                  {conflict && (
                    <p role='alert'>
                      Your profile changed elsewhere. Reset to load the latest details.
                    </p>
                  )}
                  <div className={s.row}>
                    <Button
                      type='submit'
                      disabled={
                        !changed || conflict || invalidSite || fields.name.trim().length < 2
                      }
                    >
                      {operation === 'save' && <LoadingRing />} Save changes
                    </Button>
                    <Button variant='outline' type='button' disabled={!changed} onClick={reset}>
                      Reset
                    </Button>
                    <p role='status'>
                      {operation === 'save'
                        ? 'Saving profile…'
                        : message || (changed ? 'Unsaved changes' : '')}
                    </p>
                  </div>
                </fieldset>
              </form>
            </>
          ) : (
            <Security
              key={panel}
              onDeleted={onDeleted}
              panel={panel}
              profile={profile}
              application={application}
              refresh={refresh}
              setChanging={setChanging}
              setRecovery={setRecovery}
            />
          )}
          {error && <p role='alert'>{error}</p>}
        </div>
      </div>
    </>
  );
}
