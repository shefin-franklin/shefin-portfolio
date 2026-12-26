'use client';
import { ToolHeader, ToolSurface } from '@/features/tools/surface';
import Link from 'next/link';
import { useExpiry } from '../tools/use-expiry';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { Locked, LockedAccess } from './locked';
import { IconLock, IconRotateClockwise2, IconArrowUp } from '@tabler/icons-react';
import { useToolMember } from '../tools/member';
import { useQueryOption } from '@/hooks/use-query-option';
import { CodeLibrary } from './member';
import { RequestError } from '@/lib/http';
import { Button, buttonVariants } from '@/components/ui/button';
import { Content } from './content';
import { DesignControls } from './design';
import { contrast, defaults, graphic } from '#shared/qr-graphics';
import { Access, defaults as accessDefaults, IssuedCode, requiresLink } from './access';
import { status, type Issued } from './requests';
import { mergeStatus } from './issued-status';
import { serializeOnline, payload, type Kind, type Fields } from '#shared/qr-payload';
import { Preview, type Result } from './preview';
import s from './studio.module.css';

export function Studio({ origin, projectHref }: { origin: string; projectHref?: string }) {
  const [session, restart] = useState(0);
  const identity = useToolMember('qr');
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
  revision,
  refresh,
  failed
}: { origin: string; projectHref?: string; reset: () => void } & ReturnType<typeof useToolMember>) {
  const [library, setLibrary] = useQueryOption('library');
  const showCodes = library === '1';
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
    (code: Issued, snapshot?: Issued) => setCodes((list) => mergeStatus(list, code, snapshot)),
    []
  );
  useExpiry(codes, (now) => {
    setCodes((list) =>
      list.map((code) =>
        code.remaining !== 0 && code.expires && Date.parse(code.expires) <= now
          ? { ...code, remaining: 0 }
          : code
      )
    );
  });
  // Status reads never consume a scan. A count update shouldn't start another
  // status request or force a new image render and scan verification.
  const activeId = active?.remaining === 0 ? undefined : active?.id;
  const checkActive = useEffectEvent(async (id: string, signal: AbortSignal) => {
    if (!active || active.id !== id || document.hidden) return;
    try {
      const latest = await status(id, signal);
      if (!signal.aborted && (active.paused || active.remaining !== latest.remaining))
        update({ ...active, ...latest, paused: false }, active);
    } catch (error) {
      if (signal.aborted || !(error instanceof RequestError)) return;
      if (error.status === 410) update({ ...active, remaining: 0 });
      if (error.status === 423 && !active.paused) update({ ...active, paused: true }, active);
    }
  });
  useEffect(() => {
    if (!activeId) return;
    let request: AbortController | undefined;
    const check = () => {
      request?.abort();
      request = new AbortController();
      void checkActive(activeId, request.signal);
    };
    window.addEventListener('focus', check);
    // Changes from another tab apply immediately. Coalesce quick tab
    // switches when there hasn't been a live event yet.
    const initial = revision ? undefined : setTimeout(check, 100);
    if (revision) check();
    const timer = setInterval(check, 90000);
    return () => {
      request?.abort();
      clearTimeout(initial);
      window.removeEventListener('focus', check);
      clearInterval(timer);
    };
  }, [activeId, revision]);
  const prepared = useMemo(() => {
    if (kind === 'Multi-link' && !online) return { error: 'Sign in to create a multi-link code.' };
    try {
      if (!online) return { direct: payload(kind, drafts[kind] || {}, links) };
      return { message: serializeOnline(kind, drafts[kind] || {}, links) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Check your input.' };
    }
  }, [online, kind, drafts, links]);
  const expired = active?.remaining === 0;
  const paused = active?.paused;
  const activeUrl = active?.url;
  const result = useMemo<Result>(() => {
    try {
      if (prepared.error) return { error: prepared.error };
      if (expired) return { error: 'QR code expired' };
      if (paused) return { error: 'QR code paused' };
      const value = online ? activeUrl : prepared.direct;
      if (!value) return { error: 'Create a secure QR code to see your preview.' };
      const code = graphic(value, design);
      const warning =
        contrast(design) < 4.5 ? 'Use a darker foreground and lighter background.' : '';
      return { code, value, warning };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Check your input.' };
    }
  }, [prepared, expired, paused, activeUrl, online, design]);
  function change(key: string, value: string) {
    select('');
    setDrafts((old) => ({ ...old, [kind]: { ...old[kind], [key]: value } }));
  }
  return (
    <ToolSurface className={s.studio}>
      <ToolHeader id='qr'>
        <div className={s.headerActions}>
          {!failed &&
            (member ? (
              <Button
                variant='outline'
                size='sm'
                aria-expanded={showCodes}
                onClick={() => setLibrary(showCodes ? null : '1')}
              >
                {showCodes ? 'Close library' : 'My codes'}
              </Button>
            ) : member === null ? (
              <Locked
                feature='My codes'
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                description='See your online codes, check opens and remaining scans, and pause, resume or revoke access.'
              />
            ) : null)}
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
      </ToolHeader>
      {failed && (
        <div role='alert' className={s.account}>
          Unable to check your account. <Button onClick={() => void refresh()}>Retry</Button>
        </div>
      )}
      <div
        hidden={!!member && failed}
        inert={member === undefined && !failed}
        aria-busy={member === undefined && !failed}
      >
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
                      update({ ...active, paused: true }, active);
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
        <div className='flex flex-wrap gap-x-5'>
          <Link href='/qr/api'>REST API</Link>
          {projectHref && <Link href={projectHref}>About this project</Link>}
        </div>
      </div>
    </ToolSurface>
  );
}
