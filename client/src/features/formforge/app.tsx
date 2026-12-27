'use client';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import QueryProvider from '@/components/layout/query-provider';
import {
  definition,
  issue,
  root,
  type Workspace,
  type Summary,
  type Definition
} from '#shared/forms';
import { ToolHeader, ToolSurface } from '../tools/surface';
import { useToolMember } from '../tools/member';
import { useTask } from '../studio/ui';
import { download, toBlob } from '../studio/files';
import { qr } from '../studio/qr';
import { api } from './api';
import { Respond } from './respond';
import { Builder, starter, templates } from './builder';
import { Dashboard } from './dashboard';
import s from './forms.module.css';

export default function FormForge() {
  return (
    <QueryProvider>
      <ToolSurface className={s.shell}>
        <Shell />
      </ToolSurface>
    </QueryProvider>
  );
}
function Shell() {
  const { member, failed, refresh } = useToolMember('mirror');
  const query = useSearchParams();
  if (failed) return <button onClick={() => void refresh()}>Retry account check</button>;
  if (member === undefined) return <p>Opening FormForge…</p>;
  return (
    <Studio
      key={member?.id ?? 'guest'}
      member={member?.id}
      initial={query.get('form')}
      event={query.get('event')}
    />
  );
}
const pending = 'formforge:sign-in-draft';
function Studio({
  member,
  initial,
  event
}: {
  member?: string;
  initial: string | null;
  event: string | null;
}) {
  const [w, load] = useState<Workspace>();
  const [draft, set] = useState<Definition>(() =>
    event && /^[a-f0-9-]{36}$/.test(event) && member ? { ...starter(1), event } : starter()
  );
  const [uploading, setUploading] = useState(false);
  const [dirty, mark] = useState(false);
  const [tab, view] = useState('Build');
  const [secret, reveal] = useState('');
  const [invite, setInvite] = useState('');
  const [role, setRole] = useState('viewer');
  const [short, setShort] = useState('');
  const { busy, run, status, clear } = useTask();
  const library = useQuery({
    queryKey: ['forms', member],
    queryFn: () => api<Summary[]>('forms/mine', member),
    enabled: !!member,
    gcTime: 0
  });
  const owner = w?.role === 'owner';
  const path = w ? location.origin + root + '/' + w.id : '';
  function replace(data?: Workspace, config = data?.config ?? starter()) {
    load(data);
    set(config);
    mark(false);
    view(data?.live || data?.role === 'viewer' ? 'Responses' : 'Build');
    reveal('');
    setShort('');
    setInvite('');
    clear();
    const url = new URL(location.href);
    url.searchParams.delete('event');
    if (data) url.searchParams.set('form', data.id);
    else url.searchParams.delete('form');
    history.replaceState(null, '', url);
  }
  function open(id: string) {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    void run(async () => replace(await api<Workspace>('forms/' + id, member)));
  }
  useEffect(() => {
    if (!member || event) return;
    if (initial && /^[a-f0-9-]{36}$/.test(initial)) {
      open(initial);
      return;
    }
    try {
      const raw = sessionStorage.getItem(pending);
      if (raw) {
        sessionStorage.removeItem(pending);
        const parsed = definition.safeParse(JSON.parse(raw));
        if (parsed.success) {
          set(parsed.data);
          mark(true);
        }
      }
    } catch {
      /* Storage is optional. */
    }
    // Restore only on the first account render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function change(d: Definition) {
    set(d);
    mark(true);
    clear();
  }
  function command(op: string, values: object = {}) {
    void run(async () => {
      if (op === 'save' || op === 'copy') {
        const data = definition.safeParse(draft);
        if (!data.success)
          throw Error(
            'Check ' + data.error.issues[0].path.join(' › ') + '. ' + data.error.issues[0].message
          );
        const problem = issue(data.data);
        if (problem) throw Error(problem);
        if (!member) {
          sessionStorage.setItem(pending, JSON.stringify(data.data));
          mark(false);
          setTimeout(() => location.assign('/auth/sign-in?next=' + root), 100);
          return;
        }
        if (!w || op === 'copy') {
          const config =
            op === 'copy'
              ? {
                  ...data.data,
                  title: data.data.title.slice(0, 80) + ' copy',
                  banner: '',
                  event: '',
                  notify: false,
                  hook: false
                }
              : data.data;
          const created = await api<Workspace>('forms/create', member, config);
          replace(created);
          void library.refetch();
          return 'Draft created. Publish when ready.';
        }
        values = { config: data.data };
      }
      if (!w) return;
      const result = await api<Workspace & { secret?: string }>('forms/' + w.id, member, {
        op,
        version: w.version,
        ...values
      });
      if (op === 'delete') replace();
      else if (op === 'remove') {
        const latest = await api<Workspace>('forms/' + w.id, member);
        load(latest);
      } else {
        load(result);
        set(result.config);
        mark(false);
        reveal(result.secret ?? '');
        setInvite('');
        if (op === 'publish') view('Share');
        if (op === 'pause') view('Build');
      }
      void library.refetch();
      return op === 'save' ? 'Changes saved.' : 'Updated.';
    });
  }
  const editable = !w?.live && w?.role !== 'viewer';
  const locked = dirty || busy || uploading;
  const preview = (
    <Respond key={JSON.stringify(draft.questions)} form={{ ...draft, version: w?.version ?? 1 }} />
  );
  return (
    <>
      <ToolHeader id='formforge' subtitle='Forms, quizzes and response reports'>
        <button
          disabled={busy || uploading}
          onClick={() => {
            if (!dirty || confirm('Discard unsaved changes?')) replace(undefined, starter(3));
          }}
        >
          + New form
        </button>
      </ToolHeader>
      <div className={s.stack}>
        <div className={s.toolbar}>
          <div className={s.row}>
            {member ? (
              <select
                aria-label='My forms'
                value={w?.id ?? ''}
                disabled={busy || uploading}
                onChange={(e) => {
                  if (e.target.value) open(e.target.value);
                }}
              >
                <option value=''>My forms ({library.data?.length ?? 0})</option>
                {library.data?.map((f) => (
                  <option value={f.id} key={f.id}>
                    {f.title} · {f.live ? 'Live' : 'Draft'} · {f.role}
                  </option>
                ))}
              </select>
            ) : (
              <small>Try the builder free. Sign in to publish.</small>
            )}
            {w && (
              <strong>
                {w.live ? 'Published' : 'Draft'} · {w.role}
              </strong>
            )}
            {dirty && <small>Unsaved changes</small>}
          </div>
          <div className={s.row}>
            {editable && (
              <button
                className={s.primary}
                disabled={busy || uploading}
                onClick={() => command('save')}
              >
                {!member ? 'Sign in to save' : w ? 'Save changes' : 'Save draft'}
              </button>
            )}
            {owner && (
              <button disabled={locked} onClick={() => command(w.live ? 'pause' : 'publish')}>
                {w.live ? 'Pause responses' : 'Publish'}
              </button>
            )}
          </div>
        </div>
        {library.error && <p role='alert'>{library.error.message}</p>}
        {status}
        <fieldset disabled={busy || uploading} className={s.stack}>
          <div className={s.row}>
            {[
              'Build',
              'Preview',
              ...(w ? ['Share', 'Responses', ...(owner ? ['Team & API'] : [])] : [])
            ].map((t) => (
              <button
                disabled={
                  (t === 'Build' && !editable) || (dirty && !['Build', 'Preview'].includes(t))
                }
                aria-pressed={tab === t}
                key={t}
                onClick={() => {
                  view(t);
                  clear();
                  reveal('');
                }}
              >
                {t}
              </button>
            ))}
            {w && owner && (
              <button disabled={locked} onClick={() => command('copy')}>
                Duplicate form
              </button>
            )}
          </div>
          {tab === 'Build' && (
            <>
              {!w && (
                <div className={s.row}>
                  <small>Start with</small>
                  {templates.map((t, i) => (
                    <button
                      key={t}
                      onClick={() => {
                        if (!dirty || confirm('Replace your unsaved draft?'))
                          replace(undefined, starter(i));
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
              <div className={s.columns}>
                <Builder
                  key={w?.id ?? 'new'}
                  d={draft}
                  update={change}
                  uploading={setUploading}
                  member={member}
                  workspace={w}
                />
                <aside className={s.side}>{preview}</aside>
              </div>
            </>
          )}
          {tab === 'Preview' && preview}
          {w && member && tab === 'Responses' && (
            <Dashboard
              key={w.version}
              w={w}
              member={member}
              remove={(response) => command('remove', { response })}
            />
          )}
          {w && tab === 'Share' && (
            <div className={s.card}>
              <h2>Share {w.config.title}</h2>
              {!w.live && <p>Publish to open this link for responses.</p>}
              <label>
                Public link
                <input value={path} readOnly onFocus={(e) => e.target.select()} />
              </label>
              <div className={s.row}>
                <button
                  onClick={() =>
                    void run(async () => {
                      await navigator.clipboard.writeText(path);
                      return 'Link copied.';
                    })
                  }
                >
                  Copy link
                </button>
                <button
                  onClick={() =>
                    void run(async () => download('form-qr.png', await toBlob(qr(path, 1024))))
                  }
                >
                  Download QR
                </button>
                <button
                  disabled={!w.live || !!short}
                  onClick={() =>
                    void run(async () => {
                      const r = await api<{ link: { slug: string } }>(
                        'short-links/create',
                        undefined,
                        { member, destination: path, expires: null, limit: null }
                      );
                      setShort(location.origin + '/url-shortener/' + r.link.slug);
                    })
                  }
                >
                  Create short link
                </button>
                {w.live && (
                  <a target='_blank' rel='noreferrer' href={path}>
                    Open form ↗
                  </a>
                )}
              </div>
              {short && (
                <label>
                  Short link
                  <input readOnly value={short} onFocus={(e) => e.target.select()} />
                </label>
              )}
              <label>
                Embed on an HTTPS website
                <textarea
                  rows={3}
                  readOnly
                  onFocus={(e) => e.target.select()}
                  value={
                    '<iframe title="FormForge" src="' +
                    location.origin +
                    '/embed/formforge/' +
                    w.id +
                    '" width="100%" height="820" style="border:0"></iframe>'
                  }
                />
              </label>
            </div>
          )}
          {w && owner && tab === 'Team & API' && (
            <div className={s.card}>
              <h2>Team access</h2>
              <p>
                Viewers can read and export responses, including files. Editors can also change
                paused forms. Only the owner can publish and manage access.
              </p>
              <div className={s.row}>
                <label>
                  Verified account email
                  <input type='email' value={invite} onChange={(e) => setInvite(e.target.value)} />
                </label>
                <label>
                  Access
                  <select value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value='viewer'>Viewer</option>
                    <option value='editor'>Editor</option>
                  </select>
                </label>
                <button onClick={() => command('team', { email: invite.trim(), role })}>
                  Grant access
                </button>
              </div>
              {w.team.map((t) => (
                <div className={s.row} key={t.email}>
                  {t.email} · {t.role}
                  <button onClick={() => command('team', { email: t.email, role: 'remove' })}>
                    Remove
                  </button>
                </div>
              ))}
              <hr />
              <h2>Developer API</h2>
              <p>
                Read responses without attachments. Keep the bearer token on your server. Generating
                another token immediately replaces the previous one.
              </p>
              <code>
                GET {location.origin}/api/forms/v1/{w.id}/responses
              </code>
              <code>Authorization: Bearer YOUR_TOKEN</code>
              {secret && (
                <label>
                  Copy now · only shown once
                  <input readOnly value={secret} onFocus={(e) => e.target.select()} />
                </label>
              )}
              <div className={s.row}>
                <button
                  onClick={() => {
                    if (!w.hasKey || confirm('Replace the existing API token?')) command('key');
                  }}
                >
                  {w.hasKey ? 'Rotate token' : 'Generate token'}
                </button>
                {w.hasKey && <button onClick={() => command('revoke')}>Revoke token</button>}
              </div>
              <hr />
              <button
                className={s.danger}
                onClick={() => {
                  if (
                    confirm('Permanently delete this form, its responses and certificate records?')
                  )
                    command('delete');
                }}
              >
                Delete form
              </button>
            </div>
          )}
        </fieldset>
        <small>
          Free plan · 20 owned forms · 100 responses and 10 MB per form · 10 collaborators
        </small>
      </div>
    </>
  );
}
