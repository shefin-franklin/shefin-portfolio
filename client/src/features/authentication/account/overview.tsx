import { LoadingRing } from '@/components/loading-ring';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { requestMessage } from '@/lib/http';
import { useBookmarkChange } from '@/features/portfolio/bookmarks';
import { accountRequest } from './api';
import s from './account.module.css';

type Summary = {
  active: number;
  count: number;
  refreshAfterMs: number | null;
  recent: { label: string; count: number; state: string }[];
};
const tools = [
  {
    key: 'links',
    title: 'Short links',
    metric: 'clicks',
    path: '/url-shortener',
    Icon: Icons.link
  },
  { key: 'qr', title: 'QR codes', metric: 'scans', path: '/qr', Icon: Icons.qrCode }
] as const;

export function Overview({
  member,
  leave
}: {
  member: string;
  leave: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  const change = useBookmarkChange();
  const report = useQuery({
    queryKey: ['account', '/api/auth', 'overview', member],
    queryFn: ({ signal }) =>
      accountRequest<Record<'links' | 'qr', Summary> & { bookmarks?: string[] }>(
        '/api/auth/overview',
        'POST',
        { member },
        signal
      ),
    gcTime: 0,
    retry: false,
    refetchInterval: ({ state }) => {
      // Keep the periodic fallback, but refresh at the next expiry even when
      // the expiring item is outside the three most recent results.
      if (state.error) return 60000;
      return Math.max(
        1000,
        Math.min(
          60000,
          state.data?.links.refreshAfterMs ?? 60000,
          state.data?.qr.refreshAfterMs ?? 60000
        )
      );
    }
  });
  if (report.isError)
    return (
      <div role='alert' className='py-6'>
        Couldn’t load your tools.{' '}
        <Button variant='outline' onClick={() => void report.refetch()}>
          Retry
        </Button>
      </div>
    );
  if (!report.data)
    return (
      <p role='status' className='py-6'>
        <LoadingRing /> Loading your tools…
      </p>
    );
  const paths = report.data.bookmarks ?? [];
  const posts = paths.filter((path) => path.startsWith('/blog/')).length;
  return (
    <div className={s.overview}>
      <div role='region' aria-label='Saved items'>
        <div className={s.row}>
          <Icons.bookmark size={21} aria-hidden />
          <h2>Saved items</h2>
        </div>
        <p>
          {paths.length
            ? 'Only published items appear in your lists.'
            : 'Bookmark a post or project to find it here on any device.'}
        </p>
        <div className={s.row}>
          <Link
            onClickCapture={leave}
            href='/blog?saved=1'
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Saved posts ({posts}) <Icons.arrowRight />
          </Link>
          <Link
            onClickCapture={leave}
            href='/projects?saved=1'
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
          >
            Saved projects ({paths.length - posts}) <Icons.arrowRight />
          </Link>
          {paths.length > 0 && (
            <Button
              variant='ghost'
              size='sm'
              disabled={change.isPending}
              onClick={() => {
                if (window.confirm('Remove all saved posts and projects from your account?'))
                  change.mutate({ member, clear: paths });
              }}
            >
              Clear saved items
            </Button>
          )}
        </div>
        {change.error && (
          <p role='alert'>{requestMessage(change.error, 'Could not clear saved items.')}</p>
        )}
      </div>
      {tools.map(({ key, title, metric, path, Icon }) => {
        const data = report.data[key];
        return (
          <div key={key} role='region' aria-label={title}>
            <div className={s.row}>
              <Icon size={21} />
              <h2>{title}</h2>
            </div>
            <p>
              {data.active.toLocaleString()} active · {data.count.toLocaleString()} {metric} on
              saved {title.toLowerCase()}
            </p>
            {data.recent.length ? (
              <ul>
                {data.recent.map((row, i) => (
                  <li key={i}>
                    <span>{row.label || 'QR code'}</span>
                    <small>
                      {row.state} · {row.count.toLocaleString()} {metric}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No saved {title.toLowerCase()} yet.</p>
            )}
            <div className={s.row}>
              <Link onClickCapture={leave} href={path} className={buttonVariants({ size: 'sm' })}>
                {key === 'qr' ? 'Create QR code' : 'Shorten URL'}
              </Link>
              <Link
                onClickCapture={leave}
                aria-label={'View all ' + title.toLowerCase()}
                href={path + '?library=1'}
                className={buttonVariants({ size: 'sm', variant: 'outline' })}
              >
                View all <Icons.arrowRight />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
