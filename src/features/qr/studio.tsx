'use client';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Locked, LockedAccess, signInUrl } from './locked';
import { IconLock, IconRotateClockwise2, IconArrowUp } from '@tabler/icons-react';
import { useToolMember } from '../tools/member';
import { useSearchParams } from 'next/navigation';
import { CodeLibrary } from './member';
import { RequestError } from '@/lib/http';
import { Button, buttonVariants } from '@/components/ui/button';
import { Content } from './content';
import { DesignControls } from './design';
import { contrast, defaults, graphic } from './graphics';
import { Access, defaults as accessDefaults, IssuedCode, requiresLink } from './access';
import { status, type Issued } from './requests';
import { onlineContent, payload, type Kind, type Fields } from './payload';
import { Preview, type Result } from './preview';
import s from './studio.module.css';

export function Studio({ origin, projectHref }: { origin: string; projectHref?: string }) {
  const [session, restart] = useState(0);
  const identity = useToolMember();
  // Never carry private drafts, links or custom artwork across account changes.
  return (
    <Editor
      key={(identity.member?.id ?? 'guest') + session}
      {...identity}
      projectHref={projectHref}
      origin={origin}
      reset={() => restart(session + 1)}
    />
  );
}

function Editor({
  origin,
  projectHref,
  reset,
  member,
  refresh,
  failed
}: { origin: string; projectHref?: string; reset: () => void } & ReturnType<typeof useToolMember>) {
  const params = useSearchParams();
  const [showCodes, setShowCodes] = useState(params.get('library') === '1');
  const [kind, choose] = useState<Kind>('Link');
  const [drafts, setDrafts] = useState<Partial<Record<Kind, Fields>>>({
    Link: { url: 'https://www.shefin.dev' }
  });
  const [links, setLinks] = useState([
    { label: '', url: '' },
    { label: '', url: '' }
  ]);
  const [design, setDesign] = useState(defaults);
  const fields = drafts[kind] || {};
  // Passwords and limits belong to the selected draft, just like its fields.
  const [policies, setPolicies] = useState<Partial<Record<Kind, typeof accessDefaults>>>({});
  const settings = policies[kind] ?? accessDefaults;
  const configure = (patch: Partial<typeof accessDefaults>) =>
    setPolicies((prev) => ({ ...prev, [kind]: { ...(prev[kind] ?? accessDefaults), ...patch } }));
  const [creating, setCreating] = useState(false);
  const [codes, setCodes] = useState<Issued[]>([]);
  // Switching tabs preserves the issued URL. Editing a draft detaches only
  // that draft, so returning to it cannot silently generate a duplicate.
  const [selected, setSelected] = useState<Partial<Record<Kind, string>>>({});
  const select = (id: string) => setSelected((prev) => ({ ...prev, [kind]: id }));
  const active = codes.find((code) => code.id === selected[kind]);
  const offline = !member || !!fields.offline;
  const online = !!member && requiresLink(kind, settings, offline);
  const client = useQueryClient();
  const account = member?.id;
  useEffect(() => {
    if (account && codes.length)
      void client.invalidateQueries({ queryKey: ['qr-library', account] });
  }, [account, client, codes]);
  const update = useCallback(
    (code: Issued) =>
      setCodes((list) =>
        list.map((item) => (item.id === code.id && item.remaining !== 0 ? code : item))
      ),
    []
  );
  useEffect(() => {
    if (!codes.some((code) => code.expires && code.remaining !== 0)) return;
    const timer = setInterval(() => {
      const now = Date.now();
      const elapsed = (code: Issued) =>
        code.remaining !== 0 && !!code.expires && Date.parse(code.expires) <= now;
      setCodes((list) =>
        list.some(elapsed)
          ? list.map((code) => (elapsed(code) ? { ...code, remaining: 0 } : code))
          : list
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [codes]);
  // Recheck the current code when returning from a test scan, without claiming an open.
  useEffect(() => {
    if (!active || active.remaining === 0) return;
    let disposed = false;
    const check = async () => {
      if (document.hidden) return;
      try {
        const latest = await status(active.id);
        if (!disposed && (active.paused || active.remaining !== latest.remaining))
          update({ ...active, ...latest, paused: false });
      } catch (error) {
        if (!disposed && error instanceof RequestError) {
          if (error.status === 410) update({ ...active, remaining: 0 });
          if (error.status === 423 && !active.paused) update({ ...active, paused: true });
        }
      }
    };
    window.addEventListener('focus', check);
    const timer = setInterval(check, 30000);
    return () => {
      disposed = true;
      window.removeEventListener('focus', check);
      clearInterval(timer);
    };
  }, [active, update]);
  const prepared = useMemo(() => {
    if (kind === 'Multi-link' && !online) return { error: 'Sign in to create a multi-link code.' };
    try {
      if (!online) return { direct: payload(kind, drafts[kind] || {}, links) };
      const { fields, links: clean } = onlineContent(kind, drafts[kind] || {}, links);
      return { message: JSON.stringify({ kind, fields, links: clean }) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Check your input.' };
    }
  }, [online, kind, drafts, links]);
  const result = useMemo<Result>(() => {
    try {
      if (prepared.error) return { error: prepared.error };
      if (active?.remaining === 0) return { error: 'QR code expired' };
      if (active?.paused) return { error: 'QR code paused' };
      const value = online ? active?.url : prepared.direct;
      if (!value) return { error: 'Create a secure QR code to see your preview.' };
      const code = graphic(value, design);
      const warning =
        contrast(design) < 4.5 ? 'Use a darker foreground and lighter background.' : '';
      return { code, value, warning };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Check your input.' };
    }
  }, [prepared, active, online, design]);
  function change(key: string, value: string) {
    select('');
    setDrafts((old) => ({ ...old, [kind]: { ...old[kind], [key]: value } }));
  }
  return (
    <main className={s.studio}>
      <div className={s.heading}>
        <h1>QR code generator</h1>
        <Button
          disabled={creating}
          variant='outline'
          onClick={() => {
            if (
              window.confirm(
                codes.length
                  ? 'Clear drafts and local links? Save the image first. You can still manage shared codes in My codes.'
                  : 'Clear all QR content, logo and design settings?'
              )
            )
              reset();
          }}
        >
          <IconRotateClockwise2 />
          Reset
        </Button>
      </div>
      {member && failed && (
        <div role='alert' className={s.account}>
          Unable to check your account. Retry to continue without losing your draft.
          <Button onClick={() => void refresh()}>Retry</Button>
        </div>
      )}
      <div hidden={!!member && failed}>
        {!member && (
          <div className={s.account}>
            <Locked
              feature='My codes'
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
              description='See your online codes, check opens and remaining scans, and pause, resume or revoke access.'
            />
            {failed ? (
              <Button size='sm' variant='outline' onClick={() => void refresh()}>
                Retry account check
              </Button>
            ) : member === undefined ? (
              <span role='status'>Checking account…</span>
            ) : (
              <Link href={signInUrl} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                Sign in
              </Link>
            )}
          </div>
        )}
        {member && (
          <div className={s.account}>
            <Link href='/auth/account' className='min-w-0 truncate underline underline-offset-4'>
              {member.name}
            </Link>
            <Button
              variant='outline'
              size='sm'
              aria-expanded={showCodes}
              onClick={() => setShowCodes(!showCodes)}
            >
              {showCodes ? 'Close library' : 'My codes'}
            </Button>
          </div>
        )}
        {member && showCodes && <CodeLibrary member={member.id} codes={codes} update={update} />}
        <div className={s.workspace}>
          <div className={s.editor}>
            <div className={s.panel}>
              <h2>Content</h2>
              <fieldset disabled={creating} className='min-w-0'>
                <Content
                  advanced={!!member}
                  kind={kind}
                  choose={choose}
                  fields={fields}
                  change={change}
                  links={links}
                  setLinks={(value) => {
                    select('');
                    setLinks(value);
                  }}
                />
                {member ? (
                  <Access
                    member={member.id}
                    key={kind}
                    busy={creating}
                    setBusy={setCreating}
                    settings={settings}
                    change={(patch) => {
                      select('');
                      configure(patch);
                    }}
                    forced={kind === 'Multi-link' || (kind === 'Text' && !offline)}
                    online={online}
                    offline={offline}
                    kind={kind}
                    changeMode={(value) => {
                      configure({ online: false });
                      change('offline', value ? 'true' : '');
                    }}
                    origin={origin}
                    message={prepared.message}
                    created={active}
                    onCreate={(code) => {
                      setCodes((list) => [code, ...list]);
                      select(code.id);
                    }}
                  />
                ) : (
                  <LockedAccess text={kind === 'Text'} />
                )}
              </fieldset>
              {active && <IssuedCode key={active.id} code={active} update={update} />}
              {active?.remaining === 0 && (
                <Button variant='outline' onClick={() => select('')}>
                  Create another code
                </Button>
              )}
            </div>
            <div className={s.panel}>
              <div className={s.designHeading}>
                <h2>Customise</h2>
                <a href='#qr-preview'>
                  <IconArrowUp size={15} />
                  View preview
                </a>
              </div>
              <DesignControls
                advanced={!!member}
                design={design}
                update={(patch) => setDesign((d) => ({ ...d, ...patch }))}
              />
            </div>
          </div>
          <div id='qr-preview' className={s.output} tabIndex={-1}>
            <Preview
              advanced={!!member}
              verify={async () => {
                if (!member || (await refresh())?.id !== member.id) return false;
                if (active) {
                  try {
                    await status(active.id);
                  } catch (error) {
                    if (error instanceof RequestError && error.status === 410)
                      update({ ...active, remaining: 0 });
                    if (error instanceof RequestError && error.status === 423)
                      update({ ...active, paused: true });
                    throw error;
                  }
                }
                return true;
              }}
              key={kind}
              result={result}
              viewer={online ? 'Open link' : undefined}
            />
            <div className={s.local}>
              <IconLock size={15} />
              {online ? 'Encrypted on your device' : 'Generated on your device'}
            </div>
          </div>
        </div>
      </div>
      <div className={s.guide}>
        <p>
          Make a free QR code for a website, text, a contact, Wi-Fi or multiple links. Add your logo
          and export SVG or high-resolution PNG files when signed in. Basic PNG codes are free to
          create without an account.
        </p>
        {projectHref && <Link href={projectHref}>About this project</Link>}
      </div>
    </main>
  );
}
