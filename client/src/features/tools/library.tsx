import { LoadingRing } from '@/components/loading-ring';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Icons } from '@/components/icons';
import dynamic from 'next/dynamic';
import { requestMessage } from '@/lib/http';
import {
  codeFilters,
  defaultOptions,
  libraryOrders,
  linkFilters,
  searchLimit,
  type LibraryOptions
} from '#shared/tool-library';
import { useExpiry } from './use-expiry';

// Keep the full form library off the generator's initial load.
const LabelForm = dynamic(() => import('./label-form'), {
  loading: () => <span role='status'>Opening label editor…</span>
});

const labels = {
  all: 'All items',
  active: 'Active',
  paused: 'Paused',
  expiring: 'Expires within 7 days',
  locked: 'Password protected',
  expired: 'Expired',
  exhausted: 'Limit reached',
  newest: 'Newest first',
  oldest: 'Oldest first',
  popular: 'Most used'
};

type Library = 'qr-library' | 'short-links';
type Page<T> = { items: T[]; more: boolean };

// Keep searches in component state and POST bodies. They can contain private URLs.
export function useLibrary<T extends { expires: string | null }>(
  type: Library,
  member: string,
  load: (page: number, options: LibraryOptions, signal: AbortSignal) => Promise<Page<T>>
) {
  const [page, setPage] = useState(0);
  const [term, setTerm] = useState('');
  const [options, setOptions] = useState(defaultOptions);
  const searching = term.trim() !== options.search;
  const qr = type === 'qr-library';
  useEffect(() => {
    if (!searching) return;
    const timer = setTimeout(
      () => {
        setOptions((current) => ({ ...current, search: term.trim() }));
        setPage(0);
      },
      term.trim() ? 250 : 0
    );
    return () => clearTimeout(timer);
  }, [term, searching]);
  const query = useQuery({
    queryKey: [type, member, page, options],
    enabled: !searching,
    queryFn: ({ signal }) => load(page, options, signal),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 90000,
    retry: false
  });
  const { data, refetch } = query;
  // A removal or a filter change in another tab can empty the last page.
  if (page > 0 && !searching && data?.items.length === 0) setPage(page - 1);
  // Already expired links stay in the library. Don't refetch them in a loop.
  const next = data?.items.reduce<string | null>(
    (first, { expires }) =>
      expires &&
      Date.parse(expires) > query.dataUpdatedAt &&
      (!first || Date.parse(expires) < Date.parse(first))
        ? expires
        : first,
    null
  );
  useExpiry(next, () => {
    if (!searching) void refetch();
  });

  function select(change: Partial<LibraryOptions>) {
    setOptions((current) => ({ ...current, ...change }));
    setPage(0);
  }
  const filtered = !!options.search || options.filter !== 'all';
  const controls = (
    <div className='flex min-w-0 flex-wrap items-center gap-2'>
      <Input
        type='search'
        className='min-w-0 basis-full sm:basis-48 sm:flex-1'
        aria-label={qr ? 'Search codes' : 'Search links'}
        placeholder={qr ? 'Search name or code ID' : 'Search label, slug or destination'}
        maxLength={searchLimit}
        value={term}
        onChange={(event) => setTerm(event.target.value)}
      />
      <NativeSelect
        aria-label='Filter library'
        value={options.filter}
        className='min-w-0 max-w-full grow sm:grow-0'
        onChange={(event) => select({ filter: event.target.value as LibraryOptions['filter'] })}
      >
        {(qr ? codeFilters : linkFilters).map((value) => (
          <NativeSelectOption value={value} key={value}>
            {labels[value]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <NativeSelect
        aria-label='Sort library'
        value={options.order}
        className='min-w-0 max-w-full grow sm:grow-0'
        onChange={(event) => select({ order: event.target.value as LibraryOptions['order'] })}
      >
        {libraryOrders.map((value) => (
          <NativeSelectOption value={value} key={value}>
            {value === 'popular' ? (qr ? 'Most scans' : 'Most clicks') : labels[value]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {(filtered || term || options.order !== 'newest') && (
        <Button
          size='sm'
          variant='ghost'
          onClick={() => {
            setTerm('');
            select(defaultOptions);
          }}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
  const pagination = !searching && data && (page > 0 || data.more) && (
    <div className='flex flex-wrap items-center gap-2'>
      <Button variant='outline' size='sm' disabled={!page} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <span className='text-sm'>Page {page + 1}</span>
      <Button variant='outline' size='sm' disabled={!data.more} onClick={() => setPage(page + 1)}>
        Next
      </Button>
    </div>
  );
  const noun = qr ? 'codes' : 'links';
  const message = searching
    ? 'Searching…'
    : !data
      ? 'Loading ' + noun + '…'
      : !data.items.length
        ? filtered
          ? 'No matching ' + noun + '.'
          : qr
            ? 'No active codes yet.'
            : 'No links yet.'
        : '';
  const status =
    query.isError && !searching ? (
      <p role='alert'>{requestMessage(query.error, 'Could not load your ' + noun + '.')}</p>
    ) : (
      message && (
        <p role='status'>
          {(searching || !data) && <LoadingRing />} {message}
        </p>
      )
    );
  return {
    controls,
    pagination,
    status,
    items: searching || query.isError ? [] : (data?.items ?? []),
    loading: searching || query.isFetching,
    refetch
  };
}

export function LabelEditor({
  label = '',
  save,
  refresh,
  disabled
}: {
  label?: string;
  disabled: boolean;
  save: (previous: string, next: string) => Promise<unknown>;
  refresh: () => void;
}) {
  const [previous, setPrevious] = useState<string>();
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 2500);
    return () => clearTimeout(timer);
  }, [message]);
  if (previous === undefined)
    return (
      <>
        <Button
          size='sm'
          variant='outline'
          disabled={disabled}
          onClick={() => {
            setMessage('');
            setPrevious(label);
          }}
        >
          <Icons.edit />
          {label ? 'Rename' : 'Add label'}
        </Button>
        {message && <span role='status'>{message}</span>}
      </>
    );
  return (
    <LabelForm
      previous={previous}
      close={() => setPrevious(undefined)}
      submit={async (next) => {
        try {
          await save(previous, next);
          setPrevious(undefined);
          setMessage(next ? 'Label saved.' : 'Label removed.');
        } finally {
          refresh();
        }
      }}
    />
  );
}
