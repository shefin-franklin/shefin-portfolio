import Link from 'next/link';
import { useRef, useState, useEffect } from 'react';
import { eventRoot, type Workspace } from '#shared/events';
import { type Act } from './common';
import { useTask } from '../studio/ui';
import s from './event.module.css';

export function Scanner({ event: e, act }: { event: Workspace; act: Act }) {
  const video = useRef<HTMLVideoElement>(null);
  const [active, start] = useState(false),
    [error, say] = useState(''),
    [code, setCode] = useState('');
  const { run, status, busy, clear } = useTask();
  const allowed = !!e.role && e.phase !== 'cancelled' && e.phase !== 'draft';
  function check(value: string) {
    start(false);
    setCode('');
    say('');
    void run(async () => (await act({ op: 'scan', code: value })).message);
  }
  useEffect(() => {
    if (!allowed || !active) return;
    let closed = false,
      timer = 0,
      stream: MediaStream | undefined;
    const player = video.current!;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    async function open() {
      const { default: read } = await import('jsqr');
      if (closed) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 900 } }
      });
      if (closed) {
        stop();
        return;
      }
      player.srcObject = stream;
      await player.play();
      const canvas = document.createElement('canvas'),
        ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      function scan() {
        if (closed) return;
        if (player.readyState >= 2 && player.videoWidth) {
          canvas.width = Math.min(760, player.videoWidth);
          canvas.height = Math.round((canvas.width * player.videoHeight) / player.videoWidth);
          ctx.drawImage(player, 0, 0, canvas.width, canvas.height);
          const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = read(frame.data, frame.width, frame.height);
          if (decoded) {
            stop();
            setCode(decoded.data.slice(0, 110));
            start(false);
            return;
          }
        }
        timer = window.setTimeout(scan, 180);
      }
      scan();
    }
    void open().catch(() => {
      stop();
      if (!closed) {
        start(false);
        say('Camera unavailable. Allow camera access on HTTPS or enter the ticket code below.');
      }
    });
    const hide = () => {
      if (document.hidden) start(false);
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      closed = true;
      stop();
      window.clearTimeout(timer);
      player.srcObject = null;
      document.removeEventListener('visibilitychange', hide);
    };
  }, [active, allowed]);
  return (
    <div className={s.scanner}>
      <Link className={s.link} href={eventRoot + '/' + e.id}>
        ← {e.details.title}
      </Link>
      {allowed ? (
        <fieldset disabled={busy} className={s.panel}>
          <div className={s.row}>
            <h2>Door check-in</h2>
            <strong>
              {e.checked} / {e.confirmed}
            </strong>
          </div>
          <p>Scan the attendee’s QR code or paste their ticket code. Confirm once per guest.</p>
          <video hidden={!active} ref={video} playsInline muted aria-label='Ticket camera' />
          <button
            onClick={() => {
              setCode('');
              clear();
              say('');
              start(!active);
            }}
          >
            {active ? 'Stop camera' : 'Scan QR code'}
          </button>
          {error && <p role='alert'>{error}</p>}
          <label>
            Ticket code
            <input
              value={code}
              maxLength={110}
              onChange={(ev) => {
                clear();
                setCode(ev.target.value);
              }}
            />
          </label>
          <button
            className={s.primary}
            disabled={!code.trim() || active}
            onClick={() => check(code)}
          >
            Confirm entry
          </button>
          {status}
          <small>
            Camera frames are processed on this device. Check-in opens two hours before the start.
          </small>
        </fieldset>
      ) : (
        <p>Sign in as event staff for an active event to use the scanner.</p>
      )}
    </div>
  );
}
