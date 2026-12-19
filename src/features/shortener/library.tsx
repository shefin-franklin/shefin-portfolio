import { useEffect, useState } from 'react';
import { useExpiry } from '../tools/use-expiry';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { WhatsApp } from '@/components/whatsapp';
import { Icons } from '@/components/icons';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { requestMessage } from '@/lib/http';
import {
  linkState,
  normalizeDestination,
  type ShortLink
} from '../../../server/src/shared/short-links';
import { loadLinks, request } from './api';
import { RedirectSelect, redirectLabels } from './redirect-select';
import type { RedirectMode } from '../../../server/src/shared/short-links';
import dynamic from 'next/dynamic';
const DownloadCode = dynamic(() => import('./result-code').then((m) => m.DownloadCode));
import s from './shortener.module.css';

export function Actions({ url, disabled }: { url: string; disabled: boolean }) {
  const [message, setMessage] = useState('');
  const share = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <>
      <Button
        size='sm'
        disabled={disabled}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setMessage('Copied');
          } catch {
            setMessage('Select and copy the address above.');
          }
        }}
      >
        <Icons.copy />
        {message === 'Copied' ? 'Copied' : 'Copy link'}
      </Button>
      {!disabled && (
        <a
          href={url}
          target='_blank'
          rel='noopener noreferrer'
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          Open link <Icons.externalLink />
        </a>
      )}
      <a
        href={url + '/preview'}
        target='_blank'
        rel='noopener noreferrer'
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        Preview
      </a>
      {!disabled && <WhatsApp url={url} />}
      {share && (
        <Button
          size='sm'
          disabled={disabled}
          variant='outline'
          onClick={async () => {
            try {
              await navigator.share({ url });
            } catch (error) {
              if (!(error instanceof Error && error.name === 'AbortError'))
                setMessage('Use Copy link to share.');
            }
          }}
        >
          <Icons.share />
          Share
        </Button>
      )}
      {message && message !== 'Copied' && <p role='status'>{message}</p>}
    </>
  );
}

type Change = (slug: string, link?: ShortLink) => void;
function Item({
  link,
  prefix,
  onChange,
  refresh
}: {
  link: ShortLink;
  prefix: string;
  onChange: Change;
  refresh: () => void;
}) {
  const [draft, setDraft] = useState<{ version: number; value: string; redirect: RedirectMode }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const state = linkState(link);
  const active = state === 'Active';
  const editable = active || state === 'Paused';
  const url = prefix + link.slug;
  async function update(action: 'edit' | 'pause' | 'delete') {
    if (
      action === 'delete' &&
      !window.confirm('Delete ' + url + ' permanently? This address cannot be reused.')
    )
      return;
    setBusy(true);
    setError('');
    try {
      // Save against the version we began editing, even after a background refresh.
      const data =
        action === 'edit'
          ? { destination: draft?.value, redirect: draft?.redirect, version: draft?.version }
          : action === 'pause'
            ? { paused: !link.paused }
            : {};
      const changed = await request<ShortLink | undefined>('update', {
        slug: link.slug,
        version: link.version,
        action,
        ...data
      });
      onChange(link.slug, changed);
      setDraft(undefined);
    } catch (e) {
      setError(requestMessage(e, 'Could not change the link.'));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  return (
    <div className={s.item}>
      <div className={s.details}>
        <strong>{url}</strong>
        <p dir='ltr'>{link.destination}</p>
        <p>
          {state} · {redirectLabels[link.redirect ?? 'instant']} · {link.clicks}
          {link.limit ? ' / ' + link.limit : ''}{' '}
          {(link.limit ?? link.clicks) === 1 ? 'click' : 'clicks'} ·{' '}
          {link.expires ? 'Expires ' + new Date(link.expires).toLocaleString() : 'No expiry'}
        </p>
      </div>
      <div className={s.actions}>
        <Actions url={url} disabled={!active || busy} />
        <DownloadCode url={url} disabled={!active || busy} compact />
        {editable && (
          <>
            <Button
              variant='outline'
              size='sm'
              disabled={busy || !!draft}
              onClick={() => {
                setDraft({
                  value: link.destination,
                  redirect: link.redirect ?? 'instant',
                  version: link.version
                });
                setError('');
              }}
            >
              <Icons.edit />
              Edit
            </Button>
            <Button
              variant='outline'
              size='sm'
              disabled={busy || !!draft}
              onClick={() => void update('pause')}
            >
              {link.paused ? (
                <>
                  <Icons.play />
                  Resume
                </>
              ) : (
                <>
                  <Icons.pause />
                  Pause
                </>
              )}
            </Button>
          </>
        )}
        <Button variant='ghost' size='sm' disabled={busy} onClick={() => void update('delete')}>
          <Icons.trash />
          Delete
        </Button>
      </div>
      {draft && (
        <form
          className={s.edit}
          onSubmit={(event) => {
            event.preventDefault();
            if (editable && !busy && normalizeDestination(draft.value, prefix)) void update('edit');
          }}
        >
          <Input
            aria-label='New destination'
            maxLength={4096}
            inputMode='url'
            value={draft.value}
            onChange={(e) => setDraft({ ...draft, value: e.target.value })}
          />
          <RedirectSelect
            value={draft.redirect}
            onChange={(redirect) => setDraft({ ...draft, redirect })}
            compact
          />
          <Button
            size='sm'
            type='submit'
            disabled={busy || !editable || !normalizeDestination(draft.value, prefix)}
          >
            Save
          </Button>
          <Button
            size='sm'
            type='button'
            disabled={busy}
            variant='outline'
            onClick={() => {
              setDraft(undefined);
              setError('');
            }}
          >
            Cancel
          </Button>
          {!normalizeDestination(draft.value, prefix) && (
            <p role='alert'>Enter a public HTTPS address.</p>
          )}
        </form>
      )}
      {error && <p role='alert'>{error}</p>}
    </div>
  );
}
export function Library({
  member,
  prefix,
  onChange
}: {
  member: string;
  prefix: string;
  onChange: Change;
}) {
  const [page, setPage] = useState(0);
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (term === search) return;
    const timer = setTimeout(
      () => {
        setPage(0);
        setSearch(term);
      },
      term ? 220 : 0
    );
    return () => clearTimeout(timer);
  }, [term, search]);
  const client = useQueryClient();
  useEffect(() => {
    document.getElementById('my-links')?.scrollIntoView({ block: 'nearest' });
  }, []);
  const list = useQuery({
    queryKey: ['short-links', member, page, search],
    enabled: term === search,
    queryFn: ({ signal }) => loadLinks(member, page, search, false, signal),
    gcTime: 0,
    staleTime: 0,
    refetchInterval: 90000,
    retry: false
  });
  const [, refreshTime] = useState(0);
  useExpiry(list.data?.items, refreshTime);
  const refresh = () => void client.invalidateQueries({ queryKey: ['short-links', member] });
  return (
    <div id='my-links' className={s.library}>
      <div className={s.row}>
        <h2>My links</h2>
        <Input
          type='search'
          aria-label='Search by slug'
          placeholder='Search by slug'
          maxLength={48}
          value={term}
          onChange={(e) => {
            setTerm(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
          }}
        />
        <Button
          size='sm'
          variant='outline'
          disabled={list.isFetching || term !== search}
          onClick={refresh}
        >
          <Icons.refresh />
          Refresh
        </Button>
      </div>
      {term !== search ? (
        <p role='status'>Searching…</p>
      ) : list.isError ? (
        <p role='alert'>{requestMessage(list.error, 'Could not load your links.')}</p>
      ) : !list.data ? (
        <p>Loading links…</p>
      ) : !list.data.items.length ? (
        <p>No links found.</p>
      ) : (
        list.data.items.map((link) => (
          <Item key={link.slug} link={link} prefix={prefix} onChange={onChange} refresh={refresh} />
        ))
      )}
      {term === search && (page > 0 || list.data?.more) && (
        <div className={s.actions}>
          <Button variant='outline' size='sm' disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>Page {page + 1}</span>
          <Button
            variant='outline'
            size='sm'
            disabled={!list.data?.more}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
