import { LoadingRing } from '@/components/loading-ring';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Icons } from '@/components/icons';
import { RequestError } from '@/lib/http';
import { issue, revoke, status, type Issued } from './requests';
import type { Kind } from '#shared/qr-payload';
import s from './studio.module.css';

export const defaults = {
  label: '',
  online: false,
  limit: '',
  duration: '',
  until: '',
  protect: false,
  password: ''
};
export type Settings = typeof defaults;

export function requiresLink(kind: Kind, options: Settings, offline: boolean) {
  return (
    kind === 'Multi-link' ||
    (kind === 'Text' && !offline) ||
    options.online ||
    !!options.limit ||
    !!options.duration ||
    options.protect
  );
}

export function Access({
  member,
  busy,
  setBusy,
  settings,
  change,
  forced,
  online,
  offline,
  kind,
  changeMode,
  origin,
  message,
  created,
  onCreate
}: {
  member: string;
  busy: boolean;
  setBusy: (value: boolean) => void;
  settings: Settings;
  change: (patch: Partial<Settings>) => void;
  forced: boolean;
  online: boolean;
  offline: boolean;
  kind: Kind;
  changeMode: (offline: boolean) => void;
  origin: string;
  message?: string;
  created?: Issued;
  onCreate: (code: Issued) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const { limit, duration, until, password, protect } = settings;
  const restricted = !!limit || !!duration || protect;
  const badLimit = !!limit && (!/^[1-9]\d{0,6}$/.test(limit) || Number(limit) > 1000000);
  const summary = [
    badLimit ? 'Invalid limit' : limit && (limit === '1' ? '1 scan' : limit + ' scans'),
    duration && 'Timed',
    protect && 'Locked'
  ]
    .filter(Boolean)
    .join(' · ');
  const invalid = badLimit
    ? 'Enter a scan limit between 1 and 1,000,000.'
    : duration === 'custom' && (!until || !Number.isFinite(Date.parse(until)))
      ? 'Choose the expiry date and time.'
      : protect && password.trim().length < 12
        ? 'Use a password with at least 12 characters.'
        : '';
  async function generate() {
    if (!message || busy || invalid) return;
    setBusy(true);
    setError('');
    try {
      const end =
        duration === 'custom'
          ? Date.parse(until)
          : duration
            ? Date.now() + Number(duration) * 60000
            : null;
      if (end !== null && end <= Date.now()) return setError('Choose a future expiry time.');
      const code = await issue(
        member,
        settings.label.trim() || kind,
        origin,
        message,
        protect ? password : '',
        limit ? Number(limit) : null,
        end ? new Date(end).toISOString() : null
      );
      onCreate(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the code.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.access}>
      {kind === 'Text' && !restricted && (
        <label className={s.check}>
          <input type='checkbox' checked={offline} onChange={(e) => changeMode(e.target.checked)} />
          Plain text · offline
        </label>
      )}
      {kind === 'Text' && offline && !restricted && (
        <p>Some phone cameras offer a web search for raw text.</p>
      )}
      <button
        type='button'
        className={s.row}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Icons.lock size={18} />
        Security &amp; limits<span>{summary || (online ? 'Online' : 'Unlimited')}</span>
        <Icons.chevronDown size={16} />
      </button>
      {expanded && (
        <div className={s.controls}>
          <div className={s.pair}>
            <label htmlFor='scan-limit'>
              Scan limit
              <Input
                id='scan-limit'
                type='text'
                inputMode='numeric'
                aria-invalid={badLimit}
                placeholder='Unlimited'
                value={limit}
                onChange={(e) => change({ limit: e.target.value })}
              />
            </label>
            <label htmlFor='qr-expiry'>
              Expires after
              <NativeSelect
                id='qr-expiry'
                value={duration}
                onChange={(e) => change({ duration: e.target.value })}
              >
                <NativeSelectOption value=''>Never</NativeSelectOption>
                <NativeSelectOption value='5'>5 minutes</NativeSelectOption>
                <NativeSelectOption value='60'>1 hour</NativeSelectOption>
                <NativeSelectOption value='1440'>1 day</NativeSelectOption>
                <NativeSelectOption value='10080'>7 days</NativeSelectOption>
                <NativeSelectOption value='43200'>30 days</NativeSelectOption>
                <NativeSelectOption value='custom'>Custom date and time</NativeSelectOption>
              </NativeSelect>
            </label>
          </div>
          {duration === 'custom' && (
            <label htmlFor='qr-until'>
              Expires at · local time
              <Input
                type='datetime-local'
                id='qr-until'
                value={until}
                onChange={(e) => change({ until: e.target.value })}
              />
            </label>
          )}
          <label className={s.check}>
            <input
              type='checkbox'
              checked={protect}
              onChange={(e) => change({ protect: e.target.checked, password: '' })}
            />
            Password protection
          </label>
          {protect && (
            <label htmlFor='access-password'>
              QR password
              <Input
                id='access-password'
                aria-label='QR password'
                aria-describedby='access-hint'
                type='password'
                autoComplete='new-password'
                maxLength={256}
                placeholder='At least 12 characters'
                value={password}
                onChange={(e) => change({ password: e.target.value })}
              />
              <span id='access-hint' className='text-muted-foreground font-normal'>
                Share the password separately. It cannot be recovered.
              </span>
            </label>
          )}
          {!forced && !restricted && kind !== 'Text' && (
            <label className={s.check}>
              <input
                type='checkbox'
                checked={settings.online}
                onChange={(e) => change({ online: e.target.checked })}
              />
              Use a revocable online link
            </label>
          )}
          {restricted && (
            <p>
              Limits apply to successful online opens. Sharing or previewing the image uses no
              scans. The first limit reached expires the code.
            </p>
          )}
        </div>
      )}
      {online && !created && (
        <div className={s.create}>
          <p>
            Requires internet. The encrypted content stays on the server until expiry or revocation.{' '}
            {protect
              ? 'Only people with the link and password can open it.'
              : 'Anyone with the link can open it.'}
          </p>
          <label htmlFor='qr-name'>
            Code name (optional)
            <Input
              id='qr-name'
              value={settings.label}
              maxLength={60}
              placeholder={kind}
              onChange={(e) => change({ label: e.target.value })}
            />
          </label>
          <p>
            Use a non-sensitive name for My codes. Save the image or URL before leaving. Only the
            name and usage details appear in your library.
          </p>
          {invalid && <p role='status'>{invalid}</p>}
          {error && <p role='alert'>{error}</p>}
          <Button disabled={busy || !!invalid || !message} onClick={generate}>
            {busy ? <LoadingRing /> : <Icons.lock />}
            {busy ? 'Creating…' : 'Create secure QR code'}
          </Button>
        </div>
      )}
    </div>
  );
}

export function IssuedCode({
  code,
  update
}: {
  code: Issued;
  update: (code: Issued, snapshot?: Issued) => void;
}) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const expired = code.remaining === 0;
  async function action(type: 'copy' | 'status' | 'revoke') {
    if (
      busy ||
      (type === 'revoke' &&
        !window.confirm('Expire this code permanently? All printed copies will stop opening.'))
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      if (type === 'copy') {
        await navigator.clipboard.writeText(code.url);
        setNotice('Link copied.');
      }
      if (type === 'status') {
        update({ ...code, ...(await status(code.id)), paused: false }, code);
        setNotice('Status updated.');
      }
      if (type === 'revoke') {
        await revoke(code);
        update({ ...code, remaining: 0 });
      }
    } catch (e) {
      if (e instanceof RequestError && e.status === 410) update({ ...code, remaining: 0 });
      else if (e instanceof RequestError && e.status === 423)
        update({ ...code, paused: true }, code);
      else
        setNotice(e instanceof RequestError ? e.message : 'Action unavailable. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.issued}>
      <strong>
        {expired
          ? 'QR code expired'
          : code.paused
            ? 'QR code paused · Resume in My codes'
            : code.remaining === null
              ? 'Unlimited scans'
              : code.remaining === 1
                ? '1 scan remaining'
                : code.remaining + ' scans remaining'}
      </strong>
      {!expired && (
        <>
          <span>
            {code.expires ? 'Expires ' + new Date(code.expires).toLocaleString() : 'No time limit'}
            {code.locked ? ' · Password required' : ''}
          </span>
          <div className='flex flex-wrap gap-1'>
            <Button
              size='sm'
              variant='outline'
              disabled={busy || code.paused}
              onClick={() => void action('copy')}
            >
              <Icons.copy />
              Copy URL
            </Button>
            <Button size='sm' variant='ghost' disabled={busy} onClick={() => void action('status')}>
              Refresh status
            </Button>
            <Button size='sm' variant='ghost' disabled={busy} onClick={() => void action('revoke')}>
              Revoke
            </Button>
          </div>
        </>
      )}
      {notice && <span role='status'>{notice}</span>}
    </div>
  );
}
