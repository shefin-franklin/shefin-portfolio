'use client';

import { useRef, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useQueryOption } from '@/hooks/use-query-option';
import { requestMessage, RequestError } from '@/lib/http';
import { useLiveUpdates } from '@/hooks/use-live-updates';
import { authPaths, type Application } from '@/lib/applications';
import { Showcase } from '@/components/showcase/showcase';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { thumbnail } from '@/lib/thumbnail';
import { normalizeDestination } from '#shared/short-links';
import { accountRequest, type Profile } from './api';
import dynamic from 'next/dynamic';
import { readUsername } from '@/features/bio/username';
import { AccountUsername } from './username';
import { Landscape } from '@/features/bio/landscape';
import { Overview } from './overview';
const Security = dynamic(() => import('./security').then((m) => m.Security));
import s from './account.module.css';

const panels = ['Profile', 'Overview', 'Security', 'Devices'] as const;
const symbols = [Icons.user, Icons.dashboard, Icons.lock, Icons.laptop];

export function Account({ application }: { application?: Application }) {
  const { api, base } = authPaths(application);
  const client = useQueryClient();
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
  useEffect(() => {
    if (!suspended && me.error instanceof RequestError && [401, 403].includes(me.error.status))
      window.location.replace(login);
  }, [login, me.error, suspended]);
  return (
    <Showcase auth>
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
        ) : me.data &&
          !(me.error instanceof RequestError && [401, 403].includes(me.error.status)) ? (
          <Workspace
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
        ) : (
          <p role='status'>{!me.isError && 'Loading account…'}</p>
        )}
        {!suspended && me.isError && (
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
  profile,
  onDeleted,
  application,
  refresh,
  setChanging,
  setRecovery,
  changing
}: {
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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const fields = draft ?? profile;
  const initials = fields.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  const leaving = useRef(false);
  const conflict = !!draft && draft.revision !== profile.revision;
  const changed = (['name', 'bio', 'photo', 'website', 'newsletter'] as const).some(
    (key) => fields[key] !== profile[key]
  );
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
    if (blocked || (changed && !window.confirm('Discard unsaved profile changes and leave?')))
      event.preventDefault();
  }
  function edit(change: Partial<Profile>) {
    setMessage('');
    setError('');
    setDraft({ ...fields, ...change });
  }
  function reset() {
    setDraft(undefined);
    setMessage('');
    setError('');
  }
  async function upload(image: File) {
    setMessage('');
    setError('');
    if (
      image.size > 2 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.type)
    )
      return setError('Choose a JPEG, PNG or WebP image up to 2 MB.');
    setBusy(true);
    try {
      const photo = await thumbnail(image, 160);
      if (photo.length > 100000) throw Error();
      edit({ photo });
    } catch {
      setError('Could not read that image. Try another photo.');
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (blocked || invalidSite || conflict || !changed) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { name, bio, website, photo, revision, newsletter } = fields;
    try {
      await accountRequest(api + '/me', 'PATCH', {
        name,
        bio,
        website,
        photo,
        revision,
        newsletter
      });
      setDraft(undefined);
      setMessage('Profile saved.');
      refresh();
    } catch (e) {
      setError(requestMessage(e, 'Could not save your profile.'));
      refresh();
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    if (changed && !window.confirm('Discard your unsaved profile changes and sign out?')) return;
    setBusy(true);
    try {
      await accountRequest(api + '/logout', 'POST');
      leaving.current = true;
      setDraft(undefined);
      window.location.replace(base + '/sign-in');
    } catch (e) {
      setError(requestMessage(e, 'Could not sign out.'));
      setBusy(false);
    }
  }
  return (
    <>
      <div className={s.heading}>
        <h1>My account</h1>
        <Button variant='outline' disabled={blocked} onClick={logout}>
          <Icons.logout /> Sign out
        </Button>
      </div>
      <div className={s.layout}>
        <aside className={s.sidebar}>
          <div className={s.identity}>
            <div className={s.banner} aria-hidden='true'>
              <Landscape />
            </div>
            <Avatar className={s.avatar}>
              {fields.photo && <AvatarImage src={fields.photo} alt='Profile photo' />}
              <AvatarFallback className='bg-primary text-primary-foreground text-2xl'>
                {initials || '?'}
              </AvatarFallback>
            </Avatar>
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
              <Link onClick={leave} href='/link-in-bio'>
                <Icons.user />
                My link page
                <Icons.arrowRight />
              </Link>
              <Link onClick={leave} href='/url-shortener?library=1'>
                <Icons.link />
                My links
                <Icons.arrowRight />
              </Link>
              <Link onClick={leave} href='/qr?library=1'>
                <Icons.qrCode />
                My QR codes
                <Icons.arrowRight />
              </Link>
              {profile.admin && (
                <Link onClick={leave} href='/admin'>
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
                  <p role='status'>Loading username…</p>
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
                  <p>Your photo, bio and website are only visible to you.</p>
                </div>
                <fieldset disabled={busy} className={s.form}>
                  <div>
                    <div className={s.row}>
                      <input
                        ref={file}
                        type='file'
                        accept='image/png,image/jpeg,image/webp'
                        aria-label='Profile photo'
                        hidden
                        onChange={(e) => {
                          const selected = e.target.files?.[0];
                          e.target.value = '';
                          if (selected) void upload(selected);
                        }}
                      />
                      <Button type='button' variant='outline' onClick={() => file.current?.click()}>
                        <Icons.userPen />
                        {fields.photo ? 'Change photo' : 'Upload photo'}
                      </Button>
                      {fields.photo && (
                        <Button type='button' variant='ghost' onClick={() => edit({ photo: '' })}>
                          Remove photo
                        </Button>
                      )}
                    </div>
                    <p>JPEG, PNG or WebP up to 2 MB</p>
                  </div>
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
                      Save changes
                    </Button>
                    <Button variant='outline' type='button' disabled={!draft} onClick={reset}>
                      Reset
                    </Button>
                    <p role='status'>{message || (changed ? 'Unsaved changes' : '')}</p>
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
