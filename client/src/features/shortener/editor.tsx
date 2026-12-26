'use client';
import { ToolHeader, ToolSurface } from '@/features/tools/surface';
import { useExpiry } from '../tools/use-expiry';
import { useEffect, useState, type SubmitEvent } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { requestMessage } from '@/lib/http';
import { useToolMember } from '../tools/member';
import { Locked } from '../qr/locked';
import {
  normalizeDestination,
  shortPath,
  shortSlug,
  slugHint,
  linkState
} from '#shared/short-links';
import { request, loadReceipt, type Created } from './api';
import { RedirectSelect, redirectLabels } from './redirect-select';
import { useQueryOption } from '@/hooks/use-query-option';
import type { RedirectMode } from '#shared/short-links';
import { LinkArt } from './art';
import dynamic from 'next/dynamic';
const ResultCode = dynamic(() => import('./result-code').then((m) => m.ResultCode));
import { Actions, Library } from './library';
import s from './shortener.module.css';

const login = '/auth/sign-in?next=' + shortPath;

export function Shortener({ origin, projectHref }: { origin: string; projectHref?: string }) {
  const { member, failed, refresh } = useToolMember('links');
  return (
    <ToolSurface className={s.page}>
      <ToolHeader id='shortener'>
        {failed ? (
          <Button variant='outline' onClick={() => void refresh()}>
            Retry sign-in check
          </Button>
        ) : null}
      </ToolHeader>
      <div hidden={!!member && failed}>
        <Editor
          key={member?.id ?? 'guest'}
          origin={origin}
          member={member?.id}
          loading={!failed && member === undefined}
        />
      </div>
      <div className={s.note}>
        <p>
          Share public websites only. Anyone with a short link can see its destination. Add{' '}
          <code>/preview</code> to check the address before opening it.
        </p>
        {projectHref && (
          <Link href={projectHref}>
            About this project <Icons.arrowRight size={15} />
          </Link>
        )}
      </div>
    </ToolSurface>
  );
}

function Editor({
  origin,
  member,
  loading
}: {
  origin: string;
  member?: string;
  loading: boolean;
}) {
  const client = useQueryClient();
  const [tags, setTags] = useState({ source: '', medium: '', campaign: '' });
  const [destination, setDestination] = useState('');
  const [label, setLabel] = useState('');
  const [slug, setSlug] = useState('');
  const [redirect, setRedirect] = useState<RedirectMode>('instant');
  const [duration, setDuration] = useState('');
  const [until, setUntil] = useState('');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Created>();
  const [library, setLibrary] = useQueryOption('library');
  const showLibrary = library === '1';
  const [now, tick] = useState(() => Date.now());
  const [checked, check] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => check(slug), 400);
    return () => clearTimeout(timer);
  }, [slug]);
  useExpiry(created?.link.expires, tick);
  const available = useQuery({
    queryKey: ['slug', member, checked],
    queryFn: ({ signal }) =>
      request<{ available: boolean }>(
        'available?slug=' + encodeURIComponent(checked),
        undefined,
        signal
      ),
    enabled: !!member && shortSlug.test(checked) && slug === checked && !created,
    retry: false,
    staleTime: 0,
    gcTime: 0
  });
  const checkingSlug =
    !!member && shortSlug.test(slug) && (checked !== slug || available.isFetching);
  const slugStatus = !slug
    ? ''
    : !shortSlug.test(slug)
      ? slugHint
      : checkingSlug
        ? 'Checking…'
        : available.isError
          ? 'Checked on creation'
          : available.data?.available
            ? 'Available'
            : 'Already taken';
  const prefix = origin + shortPath + '/';
  const url = normalizeDestination(destination, origin);
  const invalidLimit = !!limit && (!/^[1-9]\d{0,6}$/.test(limit) || Number(limit) > 1000000);
  const pending = loading || busy;
  const blocked =
    pending ||
    !url ||
    invalidLimit ||
    checkingSlug ||
    (!!slug &&
      (!shortSlug.test(slug) || (!available.isError && available.data?.available === false))) ||
    (duration === 'custom' && !until);
  function reset() {
    setTags({ source: '', medium: '', campaign: '' });
    setDestination('');
    setSlug('');
    setLabel('');
    check('');
    setLimit('');
    setUntil('');
    setDuration('');
    setRedirect('instant');
    setCreated(undefined);
    setError('');
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked || created) return;
    const end =
      duration === 'custom'
        ? Date.parse(until)
        : duration
          ? Date.now() + Number(duration) * 3600000
          : null;
    if (end !== null && (!Number.isFinite(end) || end <= Date.now()))
      return setError('Choose a future date and time.');
    setBusy(true);
    setError('');
    try {
      const result = await request<Created>(
        member ? 'create' : 'guest',
        member
          ? {
              destination: url,
              member,
              redirect,
              slug: slug || undefined,
              label: label.trim() || undefined,
              expires: end ? new Date(end).toISOString() : null,
              limit: limit ? Number(limit) : null
            }
          : { destination: url }
      );
      setCreated(result);
      tick(Date.now());
      void client.invalidateQueries({ queryKey: ['short-links', member] });
    } catch (e) {
      setError(requestMessage(e, 'Unable to create the link.'));
    } finally {
      setBusy(false);
    }
  }
  // Fetch this exact link while its receipt is visible. Clicks and edits
  // from other tabs must also be reflected outside the paginated library.
  const currentKey = ['short-links', member, 'current', created?.link.slug];
  const current = useQuery({
    queryKey: currentKey,
    queryFn: async ({ signal }) =>
      member && created ? loadReceipt(member, created.link.slug, signal) : null,
    enabled: !!member && !!created,
    gcTime: 0,
    staleTime: 0,
    refetchInterval: 90000,
    retry: false
  });
  // A missing row means another tab deleted the link. Only use the creation
  // receipt until the first read completes, never after a confirmed deletion.
  const receipt = current.data === undefined ? created?.link : current.data;
  const state = receipt ? linkState(receipt, now) : null;
  const canShare = state === 'Active' && !current.isError;
  const shortUrl = created ? prefix + created.link.slug : '';
  return (
    <>
      <div className={s.grid}>
        <div className={s.panel}>
          <div className={s.row}>
            <h2>{created ? 'Your short link' : 'New link'}</h2>
            {(member || created) && (
              <Button
                variant='ghost'
                size='sm'
                disabled={busy}
                onClick={() => (created ? reset() : setLibrary(showLibrary ? null : '1'))}
              >
                {created ? (
                  <>
                    <Icons.add />
                    New link
                  </>
                ) : showLibrary ? (
                  'Hide links'
                ) : (
                  'My links'
                )}
              </Button>
            )}
            {!member && !created && (
              <Locked
                feature='My links'
                login={login}
                className={s.myLinks}
                description='Manage destinations, check click counts and pause or remove your links.'
              />
            )}
          </div>
          {!created ? (
            <form onSubmit={submit} onChange={() => setError('')}>
              <fieldset disabled={pending} className={s.fields}>
                <label htmlFor='destination'>
                  Destination URL
                  <div className={s.destination}>
                    <Icons.link size={19} />
                    <Input
                      type='text'
                      inputMode='url'
                      autoComplete='off'
                      autoCapitalize='none'
                      id='destination'
                      maxLength={4096}
                      placeholder='https://example.com/long-url'
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                    />
                  </div>
                </label>
                {destination.trim() && !url && (
                  <p role='status'>
                    Enter a public HTTPS address without credentials or a custom port.
                  </p>
                )}
                <details>
                  <summary className='cursor-pointer text-sm font-medium'>
                    Campaign tracking (UTM)
                  </summary>
                  <div className='mt-3 grid gap-3'>
                    {(['source', 'medium', 'campaign'] as const).map((key) => (
                      <label key={key}>
                        utm_{key}
                        <Input
                          value={tags[key]}
                          maxLength={100}
                          onChange={(e) => setTags({ ...tags, [key]: e.target.value })}
                        />
                      </label>
                    ))}
                    <p>
                      Apply to update the destination above. Matching campaign parameters will be
                      replaced.
                    </p>
                    <Button
                      type='button'
                      variant='outline'
                      disabled={!url || !Object.values(tags).some((v) => v.trim())}
                      onClick={() => {
                        if (!url) return;
                        const target = new URL(url);
                        for (const [name, value] of Object.entries(tags))
                          if (value.trim()) target.searchParams.set('utm_' + name, value.trim());
                        if (!normalizeDestination(target.href, origin)) {
                          setError('Campaign URL is too long. Shorten the destination or tags.');
                          return;
                        }
                        setDestination(target.href);
                        setError('');
                        setTags({ source: '', medium: '', campaign: '' });
                      }}
                    >
                      Apply campaign tags
                    </Button>
                  </div>
                </details>
                {member ? (
                  <div>
                    <label htmlFor='alias'>
                      Custom slug <span className={s.optional}>Optional</span>
                    </label>
                    <div className={s.prefix}>
                      <span>
                        {new URL(prefix).host}
                        {shortPath}/
                      </span>
                      <Input
                        id='alias'
                        value={slug}
                        autoCapitalize='none'
                        autoComplete='off'
                        spellCheck={false}
                        placeholder='random'
                        maxLength={48}
                        onChange={(e) => setSlug(e.target.value.toLowerCase().trim())}
                      />
                    </div>
                    {slugStatus && <p role='status'>{slugStatus}</p>}
                    <label className='mt-4' htmlFor='private-label'>
                      Private label <span className={s.optional}>Optional</span>
                      <Input
                        id='private-label'
                        maxLength={60}
                        value={label}
                        autoComplete='off'
                        placeholder='e.g. Portfolio résumé'
                        onChange={(e) => setLabel(e.target.value)}
                      />
                    </label>
                  </div>
                ) : (
                  <div>
                    <div className={s.caption}>Custom slug</div>
                    <Locked
                      className={s.guestSlug}
                      feature='custom slugs'
                      login={login}
                      description='Choose a memorable name for your link. Your custom address will stay in My links.'
                    >
                      <span>
                        {new URL(prefix).host}
                        {shortPath}/<strong>your-name</strong>
                      </span>
                    </Locked>
                  </div>
                )}
                <div className={s.options}>
                  {member ? (
                    <>
                      <label htmlFor='duration'>
                        Expires after
                        <NativeSelect
                          id='duration'
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                        >
                          <NativeSelectOption value=''>Never</NativeSelectOption>
                          <NativeSelectOption value='1'>1 hour</NativeSelectOption>
                          <NativeSelectOption value='24'>1 day</NativeSelectOption>
                          <NativeSelectOption value='168'>7 days</NativeSelectOption>
                          <NativeSelectOption value='720'>30 days</NativeSelectOption>
                          <NativeSelectOption value='custom'>Custom date</NativeSelectOption>
                        </NativeSelect>
                      </label>
                      <label htmlFor='limit'>
                        Click limit
                        <Input
                          id='limit'
                          value={limit}
                          inputMode='numeric'
                          placeholder='Unlimited'
                          aria-invalid={invalidLimit}
                          onChange={(e) => setLimit(e.target.value)}
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <Locked
                        feature='custom expiry'
                        login={login}
                        className={s.option}
                        description='Set an expiry time or keep the link active until you remove it.'
                      >
                        <Icons.clock size={17} />7 days
                      </Locked>
                      <Locked
                        feature='click limits'
                        login={login}
                        className={s.option}
                        description='Stop a link after a specific number of redirects.'
                      >
                        Click limit
                      </Locked>
                    </>
                  )}
                </div>
                {member && <RedirectSelect value={redirect} onChange={setRedirect} />}
                {invalidLimit && <p role='alert'>Enter a whole number between 1 and 1,000,000.</p>}
                {duration === 'custom' && (
                  <label htmlFor='expiry'>
                    Expires at · local time
                    <Input
                      type='datetime-local'
                      id='expiry'
                      value={until}
                      onChange={(e) => setUntil(e.target.value)}
                    />
                  </label>
                )}
                <Button type='submit' size='lg' disabled={blocked}>
                  {busy ? 'Shortening…' : 'Shorten URL'} <Icons.arrowRight />
                </Button>
                {!member && (
                  <p>
                    Guest links last seven days. <Link href={login}>Sign in</Link> for custom names
                    and link management.
                  </p>
                )}
              </fieldset>
            </form>
          ) : receipt === null ? (
            <p role='status' className={s.hint}>
              This link was removed. Choose New link to create another one.
            </p>
          ) : (
            receipt && (
              <div className={s.fields}>
                <div className={s.result} role='status'>
                  {shortUrl}
                </div>
                <div className={s.actions}>
                  <Actions url={shortUrl} disabled={!canShare} />
                </div>
                <div className={s.target}>
                  <strong>Destination</strong>
                  <p dir='ltr'>{receipt.destination}</p>
                </div>
                <p>
                  {state} ·{' '}
                  {receipt.expires
                    ? 'Expires ' + new Date(receipt.expires).toLocaleString()
                    : 'No expiry'}
                  {member && (
                    <>
                      {' '}
                      · {receipt.clicks}
                      {receipt.limit ? ' / ' + receipt.limit : ''}{' '}
                      {(receipt.limit ?? receipt.clicks) === 1 ? 'click' : 'clicks'}
                    </>
                  )}
                </p>
                {receipt.label && <p className='wrap-anywhere'>Private label · {receipt.label}</p>}
                <p>{redirectLabels[receipt.redirect ?? 'instant']}</p>
                {current.isError && (
                  <p role='alert'>
                    Couldn’t refresh link status.{' '}
                    <button
                      type='button'
                      className='underline'
                      onClick={() => void current.refetch()}
                    >
                      Retry
                    </button>
                  </p>
                )}
                {member ? (
                  <Button variant='outline' onClick={() => setLibrary(showLibrary ? null : '1')}>
                    {showLibrary ? 'Hide links' : 'My links'}
                  </Button>
                ) : (
                  <div>
                    <p>
                      Save the link before leaving. Guest removal is available only on this screen.
                    </p>
                    <Button
                      disabled={busy}
                      variant='outline'
                      className='mt-3'
                      onClick={async () => {
                        if (!window.confirm('Remove this short link permanently?')) return;
                        setBusy(true);
                        try {
                          await request('remove-guest', {
                            slug: created.link.slug,
                            key: created.key
                          });
                          reset();
                        } catch (e) {
                          setError(requestMessage(e, 'Unable to remove link.'));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Remove link
                    </Button>
                  </div>
                )}
              </div>
            )
          )}
          {error && (
            <p role='alert' className='mt-3'>
              {error}
            </p>
          )}
        </div>
        <div className={s.panel}>
          <h2>{created ? 'Share QR code' : 'Link preview'}</h2>
          {created && !canShare ? (
            <div className={s.hint}>
              {current.isError
                ? 'Refresh the link status before sharing.'
                : receipt
                  ? 'Sharing unavailable · ' + state
                  : 'QR code unavailable'}
            </div>
          ) : created ? (
            <ResultCode url={shortUrl} disabled={!canShare} />
          ) : (
            <>
              <div className={s.art}>
                <LinkArt />
              </div>
              <div className={s.address}>
                {new URL(prefix).host}
                {shortPath}/<strong>{slug || '…'}</strong>
              </div>
              <p className={s.hint}>
                {url
                  ? 'Goes to ' + new URL(url).hostname
                  : 'Your short link and QR code will appear here.'}
              </p>
            </>
          )}
        </div>
      </div>
      {member && showLibrary && (
        <Library
          member={member}
          prefix={prefix}
          onChange={(slug, link) => {
            if (created?.link.slug === slug) {
              if (link) client.setQueryData(currentKey, link);
              else reset();
            }
          }}
        />
      )}
    </>
  );
}
