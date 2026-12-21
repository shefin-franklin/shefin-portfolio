import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Icons } from '@/components/icons';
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
  const report = useQuery({
    queryKey: ['account', '/api/auth', 'overview', member],
    queryFn: ({ signal }) =>
      accountRequest<Record<'links' | 'qr', Summary>>(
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
        Loading your tools…
      </p>
    );
  return (
    <div className={s.overview}>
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
              <Link onClick={leave} href={path} className={buttonVariants({ size: 'sm' })}>
                {key === 'qr' ? 'Create QR code' : 'Shorten URL'}
              </Link>
              <Link
                onClick={leave}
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
