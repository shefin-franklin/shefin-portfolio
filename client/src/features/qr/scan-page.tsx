'use client';
import { LoadingStatus } from '@/components/loading-ring';
import { useExpiry } from '../tools/use-expiry';
import { useEffect, useCallback, useState, useRef } from 'react';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RequestError } from '@/lib/http';
import { splitToken } from '#shared/qr-secure';
import { status, openCode, type Status } from './requests';
import { readContent } from '#shared/qr-payload';
import { Message } from './message';
import { Destinations } from './link-list';
import { save } from './images';

type Content = ReturnType<typeof readContent>;
type Screen =
  | { stage: 'loading' }
  | { stage: 'paused' }
  | { stage: 'expired' }
  | { stage: 'error'; error: string }
  | { stage: 'confirm'; info: Status; error?: string }
  | { stage: 'open'; content: Content; expires: string | null };

function failure(e: unknown): Screen {
  if (e instanceof RequestError && e.status === 423) return { stage: 'paused' };
  if (e instanceof RequestError && e.status === 410) return { stage: 'expired' };
  return {
    stage: 'error',
    error:
      e instanceof RequestError
        ? e.message
        : 'Unable to read this QR code. Check the original link.'
  };
}

async function loadScreen(
  ref: NonNullable<ReturnType<typeof splitToken>>,
  signal: AbortSignal
): Promise<Screen> {
  const info = await status(ref.id, signal);
  signal.throwIfAborted();
  // Limited or locked codes always require an explicit confirmation.
  if (info.remaining !== null || info.locked) return { stage: 'confirm', info };
  const { message, expires } = await openCode(ref.id, ref.secret, '', signal);
  return { stage: 'open', content: readContent(message), expires };
}

export function ScanPage({ token }: { token: string }) {
  const [ref] = useState(() => splitToken(token));
  const [screen, setScreen] = useState<Screen>(ref ? { stage: 'loading' } : { stage: 'expired' });
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  // A status check and a confirmed open never run concurrently. Invalidate
  // pending work before restoring a tab so old results cannot reopen a code.
  const cancel = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
  }, []);
  const check = useCallback(() => {
    if (!ref) return;
    cancel();
    const request = new AbortController();
    pending.current = request;
    const { signal } = request;
    void loadScreen(ref, signal)
      .catch(failure)
      .then((next) => {
        if (signal.aborted) return;
        pending.current = null;
        setScreen(next);
      });
  }, [cancel, ref]);
  const retry = useCallback(() => {
    if (!ref) return;
    setBusy(false);
    setScreen({ stage: 'loading' });
    check();
  }, [ref, check]);
  useEffect(() => {
    check();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) retry();
    };
    window.addEventListener('pageshow', restore);
    window.addEventListener('pagehide', cancel);
    return () => {
      cancel();
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('pagehide', cancel);
    };
  }, [check, retry, cancel]);

  const expires =
    screen.stage === 'confirm'
      ? screen.info.expires
      : screen.stage === 'open'
        ? screen.expires
        : null;
  useExpiry(expires, () => {
    cancel();
    setBusy(false);
    setScreen({ stage: 'expired' });
  });

  async function open(password: string) {
    if (!ref || pending.current || screen.stage !== 'confirm') return;
    const request = new AbortController();
    pending.current = request;
    setBusy(true);
    try {
      const { message, expires } = await openCode(ref.id, ref.secret, password, request.signal);
      if (!request.signal.aborted)
        setScreen({ stage: 'open', content: readContent(message), expires });
    } catch (e) {
      if (request.signal.aborted) return;
      if (e instanceof RequestError && e.status === 403) setScreen({ ...screen, error: e.message });
      else setScreen(failure(e));
    } finally {
      if (pending.current === request) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  if (screen.stage === 'open') return <Opened content={screen.content} />;
  return (
    <main className='mx-auto grid min-h-dvh max-w-md content-center gap-4 p-6'>
      {screen.stage === 'loading' && <LoadingStatus>Checking QR code…</LoadingStatus>}
      {screen.stage === 'expired' && (
        <>
          <Icons.clock size={32} />
          <h1 className='text-3xl font-medium tracking-tight'>QR code expired</h1>
          <p className='text-muted-foreground'>
            This code is no longer available. Ask the creator for a new one.
          </p>
        </>
      )}
      {(screen.stage === 'error' || screen.stage === 'paused') && (
        <>
          {screen.stage === 'paused' ? (
            <>
              <Icons.clock size={32} />
              <h1 className='text-3xl font-medium tracking-tight'>QR code paused</h1>
              <p>The creator has temporarily paused this code.</p>
            </>
          ) : (
            <p role='alert'>{screen.error}</p>
          )}
          <Button onClick={retry}>Try again</Button>
        </>
      )}
      {screen.stage === 'confirm' && (
        <>
          <Icons.lock size={28} />
          <h1 className='text-3xl font-medium tracking-tight'>
            {screen.info.locked ? 'Protected QR code' : 'Open QR code'}
          </h1>
          {screen.info.remaining !== null && (
            <p className='text-muted-foreground'>
              Opening this code uses one scan. {screen.info.remaining} remaining.
            </p>
          )}
          {screen.info.expires && (
            <p className='text-muted-foreground text-sm'>
              Expires {new Date(screen.info.expires).toLocaleString()}
            </p>
          )}
          <form
            method='post'
            className='grid gap-4'
            onSubmit={(event) => {
              event.preventDefault();
              void open(String(new FormData(event.currentTarget).get('password') ?? ''));
            }}
          >
            {screen.info.locked && (
              <label htmlFor='qr-pass' className='grid gap-2'>
                QR password
                <Input
                  id='qr-pass'
                  aria-label='QR password'
                  aria-describedby='qr-hint'
                  type='password'
                  name='password'
                  autoComplete='off'
                  required
                  maxLength={256}
                />
                <span id='qr-hint' className='text-muted-foreground text-sm'>
                  Use only the password shared by the QR creator.
                </span>
              </label>
            )}
            {screen.error && <p role='alert'>{screen.error}</p>}
            <Button disabled={busy} type='submit'>
              {busy ? 'Opening…' : 'Open QR code'}
            </Button>
          </form>
        </>
      )}
    </main>
  );
}

// Never redirect automatically. For protected native actions the browser offers
// an explicit action or a copyable field after the server grants access.
function Opened({ content }: { content: Content }) {
  const { kind, fields, links, value } = content;
  const [notice, setNotice] = useState('');
  if (kind === 'Text') return <Message text={value} />;
  if (kind === 'Multi-link') return <Destinations links={links} />;
  const web = ['Link', 'Location', 'Social'].includes(kind);
  const wifi = kind === 'Wi-Fi';
  const contact = kind === 'Contact';
  const label = web
    ? 'Open website'
    : kind === 'Phone'
      ? 'Call number'
      : kind === 'SMS'
        ? 'Write SMS'
        : 'Write email';
  const summary = web
    ? value
    : wifi
      ? fields.ssid
      : contact
        ? [fields.first, fields.last].filter(Boolean).join(' ')
        : fields.phone || fields.email;
  return (
    <main className='mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-6 wrap-anywhere'>
      <h1 className='text-3xl font-medium tracking-tight'>
        {web ? new URL(value).hostname : kind}
      </h1>
      <p dir='auto' className='whitespace-pre-wrap'>
        {summary}
      </p>
      {[
        fields.company,
        contact && fields.phone,
        contact && fields.email,
        contact && fields.url,
        fields.subject,
        fields.body
      ].map(
        (line, index) =>
          line && (
            <p key={index} className='text-muted-foreground whitespace-pre-wrap'>
              {line}
            </p>
          )
      )}
      {wifi && (
        <p>
          {fields.password ? 'Password' : 'Open network'}{' '}
          {fields.password && (
            <code className='whitespace-pre-wrap select-text'>{fields.password}</code>
          )}
        </p>
      )}
      {contact ? (
        <Button onClick={() => save(new Blob([value], { type: 'text/vcard' }), 'contact.vcf')}>
          Save contact
        </Button>
      ) : (
        !wifi && (
          <a className={buttonVariants()} href={value} rel='noreferrer noopener nofollow ugc'>
            {label}
            <Icons.externalLink />
          </a>
        )
      )}
      <Button
        variant='outline'
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(wifi ? fields.password || fields.ssid : summary);
            setNotice('Copied.');
          } catch {
            setNotice('Select the text above to copy it.');
          }
        }}
      >
        <Icons.copy />
        {wifi && fields.password ? 'Copy password' : contact ? 'Copy name' : 'Copy'}
      </Button>
      <span role='status'>{notice}</span>
    </main>
  );
}
