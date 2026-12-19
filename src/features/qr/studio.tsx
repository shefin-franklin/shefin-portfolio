'use client';
import Link from 'next/link';
import { qrProject } from './project';
import { useEffect, useMemo, useState } from 'react';
import { IconLock, IconRotateClockwise2, IconArrowUp } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Content } from './content';
import { DesignControls } from './design';
import { contrast, defaults, graphic } from './graphics';
import { Access, defaults as accessDefaults, IssuedCode, requiresLink } from './access';
import type { Issued } from './requests';
import { onlineContent, payload, type Kind, type Fields } from './payload';
import { Preview, type Result } from './preview';
import s from './studio.module.css';

export function Studio({ origin }: { origin: string }) {
  const [session, restart] = useState(0);
  return <Editor key={session} origin={origin} reset={() => restart(session + 1)} />;
}

function Editor({ origin, reset }: { origin: string; reset: () => void }) {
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
  const [current, select] = useState('');
  const active = codes.find((code) => code.id === current);
  const offline = !!fields.offline;
  const online = requiresLink(kind, settings, offline);
  const update = (code: Issued) =>
    setCodes((list) =>
      list.map((item) => (item.id === code.id && item.remaining !== 0 ? code : item))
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
  const prepared = useMemo(() => {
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
                  ? 'Reset the editor and discard management controls? Shared codes will still work until they expire.'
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
      <div className={s.workspace}>
        <div className={s.editor}>
          <div className={s.panel}>
            <h2>Content</h2>
            <fieldset disabled={creating} className='min-w-0'>
              <Content
                kind={kind}
                choose={(value) => {
                  if (value !== kind) {
                    select('');
                    choose(value);
                  }
                }}
                fields={fields}
                change={change}
                links={links}
                setLinks={(value) => {
                  select('');
                  setLinks(value);
                }}
              />
              <Access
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
              design={design}
              update={(patch) => setDesign((d) => ({ ...d, ...patch }))}
            />
          </div>
        </div>
        <div id='qr-preview' className={s.output} tabIndex={-1}>
          <Preview key={kind} result={result} viewer={online ? 'Open link' : undefined} />
          <div className={s.local}>
            <IconLock size={15} />
            {online ? 'Encrypted on your device' : 'Generated on your device'}
          </div>
        </div>
      </div>
      {codes.length > 0 && (
        <details className={s.history}>
          <summary>Secure codes in this session ({codes.length})</summary>
          <p>
            Editing creates a separate code. Use these controls before leaving or resetting the
            editor.
          </p>
          {codes.map((code, index) => (
            <div key={code.id}>
              <p>
                Code {codes.length - index} · {code.id.slice(0, 8)}
              </p>
              <IssuedCode code={code} update={update} />
            </div>
          ))}
        </details>
      )}
      <div className={s.guide}>
        <p>
          Make a free QR code for a website, text, a contact, Wi-Fi or multiple links. Add your logo
          and download a PNG or SVG. No account required.
        </p>
        <Link href={qrProject.href}>About this project</Link>
      </div>
    </main>
  );
}
