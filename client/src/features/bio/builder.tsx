'use client';
import { LoadingRing, LoadingStatus } from '@/components/loading-ring';
import { useSelector } from '@tanstack/react-form';
import { useUsername } from './username';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useAppForm } from '@/lib/form';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { fetchResponse, readJson, responseError, requestMessage } from '@/lib/http';
import { nextChange, validateBio, visibleLink, type BioWorkspace, type BioPage } from '#shared/bio';
import {
  accountBackground,
  defaultPalette,
  defaultLogo,
  isLetter,
  type Logo
} from '#shared/profile-art';
import { useToolMember } from '../tools/member';
import { Profile, Appearance, Links } from './fields';
import { BioCard } from './card';
import { previewPath } from './preview-url';
import { Sharing } from './sharing';
import s from './bio.module.css';

const PageCode = dynamic(() => import('./code').then((m) => m.PageCode));
const fresh: BioPage = {
  name: '',
  handle: '',
  intro: '',
  photo: '',
  font: 'sans',
  background: accountBackground,
  palette: defaultPalette,
  indexed: false,
  links: []
};
function editablePage(data: BioWorkspace, mark?: Logo) {
  // Seed new pages once. Never replace existing artwork during a session refresh.
  return data.draft ?? { ...fresh, logo: mark, handle: data.handle ?? '' };
}
const sample: BioPage = {
  ...fresh,
  name: 'Mira Lee',
  handle: 'miralee',
  intro: 'Designer and developer. I make websites and draw landscapes.',
  links: [
    ['My portfolio', 'https://example.org'],
    ['Code on GitHub', 'https://github.com'],
    ['Sketchbook', 'https://instagram.com']
  ].map(([label, url], i) => ({
    label,
    url,
    id: 'e8267cdf-e31d-4d29-a2e5-c54cb176e11' + i,
    enabled: true,
    start: null,
    end: null
  }))
};
const demo: BioWorkspace = {
  draft: sample,
  version: 0,
  views: 0,
  clicks: {},
  published: false,
  blocked: false
};

async function workspace(path: string, init: RequestInit) {
  const response = await fetchResponse('/api/bio/me' + path, { ...init, cache: 'no-store' });
  if (!response.ok) throw await responseError(response);
  return readJson<BioWorkspace>(response);
}

export function BioBuilder({ origin, projectHref }: { origin: string; projectHref?: string }) {
  const { member, failed, refresh } = useToolMember('bio');
  const id = member?.id;
  // Only the generated mark is automatic. Uploads and other profile details
  // still require the explicit copy action in the editor.
  const accountMark =
    member &&
    (member.logo && (isLetter(member.logo) || member.logo === 'brand')
      ? member.logo
      : defaultLogo(member.name));
  const query = useQuery({
    queryKey: ['bio', id],
    queryFn: ({ signal }) => workspace('?member=' + id, { signal }),
    enabled: !!id,
    retry: false,
    gcTime: 0,
    staleTime: 0
  });
  const data = member === null ? demo : query.data;
  const clicks = data ? Object.values(data.clicks).reduce((sum, n) => sum + n, 0) : 0;
  const unavailable = failed || query.isError;
  return (
    <main className={s.builder}>
      <div className={s.heading}>
        <div>
          <h1>Link in bio</h1>
          <p className={s.subtle}>One page for your work and social profiles.</p>
        </div>
        {member === null && !failed && (
          <Link href='/auth/sign-in?next=/link-in-bio' className={buttonVariants()}>
            Sign in to create a page
            <Icons.arrowRight />
          </Link>
        )}
        {id && data && !unavailable && (
          <div className={s.row}>
            <strong>
              {data.blocked
                ? 'Hidden by moderator'
                : data.published
                  ? 'Published'
                  : 'Private draft'}
            </strong>
            <span className={s.subtle}>
              {data.views} {data.views === 1 ? 'view' : 'views'} · {clicks}{' '}
              {clicks === 1 ? 'click' : 'clicks'}
            </span>
          </div>
        )}
      </div>
      {unavailable && (
        <div role='alert'>
          {requestMessage(query.error, 'Unable to check your account.')}{' '}
          <Button onClick={() => void (failed ? refresh() : query.refetch())}>Retry</Button>
        </div>
      )}
      {!data && !unavailable && <LoadingStatus>Loading your page…</LoadingStatus>}
      {/* Keep local edits mounted during a transient refresh failure. A new account gets a fresh editor. */}
      {data && (
        <div hidden={unavailable}>
          <Editor
            key={id ?? 'demo'}
            member={id}
            origin={origin}
            data={data}
            accountMark={accountMark ?? undefined}
          />
        </div>
      )}
      {projectHref && (
        <div className={s.buttons}>
          <Link className={s.subtle} href={projectHref}>
            About this project ↗
          </Link>
        </div>
      )}
    </main>
  );
}

const tabs = [
  ['Profile', Icons.user],
  ['Links', Icons.link],
  ['Design', Icons.palette]
] as const;
type Action = 'draft' | 'publish' | 'unpublish';
const progress = { draft: 'Saving draft…', publish: 'Publishing…', unpublish: 'Unpublishing…' };
function Editor({
  origin,
  member,
  data,
  accountMark
}: {
  origin: string;
  member?: string;
  data: BioWorkspace;
  accountMark?: Logo;
}) {
  const client = useQueryClient();
  const [tab, setTab] = useState('Profile');
  const [initial, setInitial] = useState(() => ({ page: editablePage(data, accountMark) }));
  const [version, setVersion] = useState(data.version);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const form = useAppForm({ defaultValues: initial });
  const handle = useSelector(form.store, (state) => state.values.page.handle);
  const check = useUsername(handle, member, data.handle);
  const renaming = !!data.handle && handle !== data.handle;
  const changed = version !== data.version;
  const save = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: (action: Action) =>
      workspace('', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          member,
          version,
          action,
          page: action === 'unpublish' ? undefined : form.state.values.page
        })
      }),
    onSuccess: async (result, action) => {
      // An in-flight refresh can predate this save, or another tab may already be ahead.
      await client.cancelQueries({ queryKey: ['bio', member] });
      if (action !== 'unpublish' && result.draft) {
        const values = { page: result.draft };
        setInitial(values);
        form.reset(values);
      }
      setVersion(result.version);
      client.setQueryData<BioWorkspace>(['bio', member], (current) =>
        current && current.version > result.version ? current : result
      );
      setMessage(
        action === 'draft'
          ? 'Draft saved.'
          : action === 'publish'
            ? 'Your page is live.'
            : 'Page taken offline.'
      );
    },
    onError: (error) => {
      setMessage(requestMessage(error, 'Could not save this page.'));
      void client.invalidateQueries({ queryKey: ['bio', member] });
    }
  });
  const busy = uploading || save.isPending;
  const url = origin + '/u/' + data.handle;
  useEffect(() => {
    if (!member) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (form.state.isDirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [form, member]);

  function submit(action: Action) {
    if (!member || changed || busy) return;
    if (action === 'unpublish') {
      if (!confirm('Take your public page offline? Your draft and username will stay saved.'))
        return;
    } else {
      const error = validateBio(form.state.values.page, origin);
      if (error) {
        setMessage(error);
        return;
      }
    }
    setMessage('');
    save.mutate(action);
  }
  return (
    <form.AppField name='page'>
      {(field) => {
        const page = field.state.value;
        const update = (patch: Partial<BioPage>) => {
          setMessage('');
          field.handleChange({ ...page, ...patch });
        };
        return (
          <div className={s.layout}>
            <div className={s.panel} id='bio-editor' tabIndex={-1}>
              <div className={s.tabs} role='group' aria-label='Edit page'>
                {tabs.map(([title, Icon]) => (
                  <button
                    type='button'
                    key={title}
                    aria-pressed={tab === title}
                    onClick={() => setTab(title)}
                  >
                    <Icon size={17} />
                    {title}
                    {title === 'Links' ? ' (' + page.links.length + ')' : ''}
                  </button>
                ))}
                <button
                  className={s.jump}
                  type='button'
                  aria-label='Jump to live preview'
                  onClick={() => document.getElementById('preview')?.focus()}
                >
                  <Icons.eye size={18} />
                </button>
              </div>
              <fieldset className={s.fieldset} disabled={busy}>
                {tab === 'Profile' ? (
                  <Profile
                    page={page}
                    update={update}
                    check={check}
                    host={new URL(origin).host}
                    member={member}
                    accountMark={accountMark}
                    setBusy={setUploading}
                  />
                ) : tab === 'Links' ? (
                  <Links page={page} update={update} clicks={data.clicks} />
                ) : (
                  <Appearance page={page} update={update} />
                )}
              </fieldset>
              <div className={s.bottom}>
                {!member ? (
                  <p className={s.subtle}>
                    Try the example. Changes are temporary.{' '}
                    <Link href='/auth/sign-up?next=/link-in-bio'>Create an account</Link> to save
                    your own page.
                  </p>
                ) : (
                  <>
                    {changed && !save.isPending && (
                      <p role='alert'>
                        Your saved page changed.{' '}
                        <Button
                          disabled={busy}
                          variant='outline'
                          onClick={() => {
                            const latest = { page: editablePage(data, accountMark) };
                            setInitial(latest);
                            form.reset(latest);
                            setVersion(data.version);
                            setMessage('');
                          }}
                        >
                          Load latest and discard edits
                        </Button>
                      </p>
                    )}
                    {renaming && (
                      <p className={s.subtle}>
                        Publishing will change your username. Old public links will redirect to your
                        new page. To rename without publishing, use My account.
                      </p>
                    )}
                    <div className={s.actions}>
                      <Button
                        disabled={busy || changed || renaming}
                        variant='outline'
                        onClick={() => submit('draft')}
                      >
                        Save draft
                      </Button>
                      <Button
                        disabled={busy || changed || data.blocked || !check.ok}
                        onClick={() => submit('publish')}
                      >
                        {data.published ? 'Publish changes' : 'Publish page'}
                        <Icons.arrowRight />
                      </Button>
                      {data.published && (
                        <Button
                          disabled={busy || changed}
                          variant='ghost'
                          onClick={() => submit('unpublish')}
                        >
                          Unpublish
                        </Button>
                      )}
                    </div>
                    {data.blocked && (
                      <p>Publication is disabled while your page is under moderation.</p>
                    )}
                  </>
                )}
                <p role='status' hidden={!save.isPending && !message}>
                  {save.isPending ? (
                    <>
                      <LoadingRing /> {progress[save.variables]}
                    </>
                  ) : (
                    message
                  )}
                </p>
                {data.published && !data.blocked && (
                  <>
                    <a target='_blank' rel='noreferrer' href={url}>
                      {url} ↗
                    </a>
                    <Sharing url={url} revision={data.revision} />
                    {data.handle && (
                      <a
                        target='_blank'
                        rel='noreferrer'
                        href={previewPath(data.handle, data.revision)}
                      >
                        Preview published WhatsApp card ↗
                      </a>
                    )}
                    <PageCode url={url} />
                  </>
                )}
              </div>
            </div>
            <Preview page={page} />
          </div>
        );
      }}
    </form.AppField>
  );
}

function Preview({ page }: { page: BioPage }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const wait = nextChange(page.links, now);
    if (wait === null) return;
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.min(Math.max(0, now + wait - Date.now()) + 20, 2_147_000_000)
    );
    return () => clearTimeout(timer);
  }, [page.links, now]);
  const links = page.links.filter((l) => visibleLink(l, now));
  return (
    <aside className={s.stage} id='preview' tabIndex={-1}>
      <div className={s.spread}>
        <strong>Live preview</strong>
        <span className={s.subtle}>
          {links.length} visible {links.length === 1 ? 'link' : 'links'}
        </span>
      </div>
      <BioCard preview page={{ ...page, links }} />
      <button
        className={s.jump}
        type='button'
        onClick={() => document.getElementById('bio-editor')?.focus()}
      >
        Back to editor ↑
      </button>
    </aside>
  );
}
