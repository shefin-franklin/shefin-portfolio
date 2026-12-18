'use client';
import Link from 'next/link';
import { qrProject } from './project';
import { useEffect, useMemo, useState } from 'react';
import { IconLock, IconRotateClockwise2, IconArrowUp } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Content } from './content';
import { DesignControls } from './design';
import { contrast, defaults, graphic } from './graphics';
import { payload, protectLinks, type Destination, type Kind, type Fields } from './payload';
import { Preview, type Result } from './preview';
import s from './studio.module.css';

export function Studio({ origin }: { origin: string }) {
  const [session, restart] = useState(0);
  return <Editor key={session} origin={origin} reset={() => restart(session + 1)} />;
}

// Invalidate the old QR immediately when links or the password change. Recolouring
// the same QR must not re-encrypt it or change the URL someone just downloaded.
function useProtectedList(links: Destination[], password: string | undefined, origin: string) {
  const request = useMemo(() => ({ links, password, origin }), [links, password, origin]);
  const [state, setState] = useState<{ request: typeof request; value?: string; error?: string }>();
  useEffect(() => {
    const { links, password, origin } = request;
    if (password === undefined) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const value = await protectLinks(links, password, origin);
        if (active) setState({ request, value });
      } catch (e) {
        if (active)
          setState({
            request,
            error: e instanceof Error ? e.message : 'Cannot encrypt this list.'
          });
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [request]);
  return state?.request === request ? state : undefined;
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
  const locked = kind === 'Multi-link' && !!fields.protect;
  const protectedList = useProtectedList(
    links,
    locked ? (fields.password ?? '') : undefined,
    origin
  );
  const result = useMemo<Result>(() => {
    try {
      if (locked && !protectedList?.value)
        return { error: protectedList?.error ?? 'Preparing protected links…' };
      const value = protectedList?.value ?? payload(kind, drafts[kind] || {}, links, origin);
      const code = graphic(value, design);
      const warning =
        contrast(design) < 4.5 ? 'Use a darker foreground and lighter background.' : '';
      return { code, value, warning };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Check your input.' };
    }
  }, [kind, drafts, links, origin, design, locked, protectedList]);
  function change(key: string, value: string) {
    setDrafts((old) => ({ ...old, [kind]: { ...old[kind], [key]: value } }));
  }
  return (
    <main className={s.studio}>
      <div className={s.heading}>
        <h1>QR code generator</h1>
        <Button
          variant='outline'
          onClick={() => {
            if (window.confirm('Clear all QR content, logo and design settings?')) reset();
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
            <Content
              kind={kind}
              choose={choose}
              fields={fields}
              change={change}
              links={links}
              setLinks={setLinks}
            />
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
          <Preview
            key={kind}
            result={result}
            viewer={
              kind === 'Multi-link'
                ? 'View links'
                : kind === 'Text' && !fields.offline
                  ? 'View text'
                  : undefined
            }
          />
          <div className={s.local}>
            <IconLock size={15} />
            Generated on your device
          </div>
        </div>
      </div>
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
