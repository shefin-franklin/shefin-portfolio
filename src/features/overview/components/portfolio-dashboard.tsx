'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { settingsUrl } from '@/config/site-settings';
import { apiClient } from '@/lib/api-client';
import { RequestError } from '@/lib/http';
import { cn } from '@/lib/utils';
import type { DashboardReport } from '../../../../server/src/services/dashboard';

const format = new Intl.NumberFormat('en-US');
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Panel({
  title,
  href,
  action,
  children
}: {
  title: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <Card className='min-w-0 gap-3'>
      <div className='flex items-center justify-between gap-2 px-4'>
        <h2 className='font-semibold'>{title}</h2>
        <Link
          href={href}
          prefetch={false}
          className='text-muted-foreground hover:text-foreground flex items-center gap-1 text-xs'
        >
          {action}
          <Icons.arrowRight className='size-3.5' />
        </Link>
      </div>
      <CardContent className='flex flex-1 flex-col'>{children}</CardContent>
    </Card>
  );
}

function Traffic({ daily }: Pick<DashboardReport, 'daily'>) {
  const peak = Math.max(1, ...daily.map((day) => day.views));
  const total = daily.reduce((sum, day) => sum + day.views, 0);
  return (
    <Panel title='Page views' action='Analytics' href={settingsUrl('analytics')}>
      <div className='flex flex-wrap items-baseline gap-x-2'>
        <strong className='text-3xl font-semibold tracking-tight'>{format.format(total)}</strong>
        <span className='text-muted-foreground text-xs'>Last 7 days · UTC</span>
      </div>
      <ol className='mt-3 grid min-h-40 flex-1 grid-cols-7 gap-1' aria-label='Daily page views'>
        {daily.map(({ day, views }, i) => (
          <li
            key={day}
            className='flex min-w-0 flex-col items-center gap-2 text-xs'
            title={date.format(new Date(day)) + ' · ' + format.format(views) + ' views'}
          >
            <div className='flex w-full flex-1 flex-col items-center justify-end gap-1.5'>
              <span className='max-w-full truncate font-medium tabular-nums'>
                {format.format(views)}
              </span>
              <div
                aria-hidden
                className={cn(
                  'w-2/3 max-w-14 rounded-t-md',
                  !views ? 'bg-muted' : i === 6 ? 'bg-primary' : 'bg-primary/55'
                )}
                style={{
                  height: views ? 'calc((100% - 1.5rem) * ' + views / peak + ')' : 2,
                  minHeight: views ? 4 : 2
                }}
              />
            </div>
            <time dateTime={day} className='text-muted-foreground'>
              {weekday.format(new Date(day))}
            </time>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function Summary({ data }: { data: DashboardReport }) {
  const { blog, projects, recent, top } = data;
  const stats = [
    ['Blog posts', blog.published, 'Published', Icons.post, '/admin/blog'],
    ['Projects', projects.published, 'Published', Icons.code, '/admin/projects'],
    [
      'Accounts',
      data.accounts,
      data.inviteOnly ? 'Invite only' : 'Sign-ups open',
      Icons.teams,
      '/admin/authentication'
    ],
    ['New enquiries', data.unread, 'Awaiting review', Icons.mail, settingsUrl('inbox')]
  ] as const;
  return (
    <div className='@container space-y-4'>
      <div className='grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4'>
        {stats.map(([label, count, caption, Icon, href]) => (
          <Link
            key={label}
            prefetch={false}
            href={href}
            className='bg-card text-card-foreground ring-foreground/10 hover:bg-accent flex min-w-0 flex-col gap-1 rounded-xl p-3 ring-1 transition-colors @xl:p-4'
          >
            <span className='flex items-center justify-between gap-1 text-sm font-medium'>
              {label}
              <Icon className='text-muted-foreground hidden size-4 @sm:block' />
            </span>
            <strong className='mt-auto text-3xl font-semibold tracking-tight tabular-nums'>
              {format.format(count)}
            </strong>
            <span className='text-muted-foreground text-xs'>{caption}</span>
          </Link>
        ))}
      </div>
      <div className='grid gap-4 @3xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]'>
        <Traffic daily={data.daily} />
        <Panel title='Top pages' action='Last 7 days' href={settingsUrl('analytics')}>
          {top.length ? (
            <ol className='flex flex-1 flex-col justify-evenly gap-3'>
              {top.map(({ path, views }) => (
                <li key={path}>
                  <div className='flex justify-between gap-3 text-sm'>
                    <span className='truncate' title={path}>
                      {path === '/' ? 'Home' : path}
                    </span>
                    <span className='font-medium tabular-nums'>{format.format(views)}</span>
                  </div>
                  <div className='bg-muted mt-1.5 h-1.5 overflow-hidden rounded-full'>
                    <div
                      className='bg-primary/75 h-full rounded-full'
                      style={{ width: (100 * views) / Math.max(1, top[0].views) + '%' }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className='text-muted-foreground my-auto py-6 text-center'>
              No page views recorded this week.
            </p>
          )}
        </Panel>
        <Panel title='Recent enquiries' action='Open inbox' href={settingsUrl('inbox')}>
          {recent.length ? (
            <ul className='divide-y'>
              {recent.map(({ id, name, status, at }) => (
                <li key={id}>
                  <Link
                    prefetch={false}
                    href={settingsUrl('inbox') + '&message=' + id}
                    className='group flex items-center gap-2 py-3'
                  >
                    <span className='mr-auto truncate font-medium group-hover:underline'>
                      {name}
                    </span>
                    {status === 'New' && (
                      <span className='bg-secondary text-secondary-foreground rounded-md px-2 py-0.5 text-xs'>
                        New
                      </span>
                    )}
                    <time className='text-muted-foreground shrink-0 text-xs' dateTime={at}>
                      {date.format(new Date(at))}
                    </time>
                    <Icons.chevronRight className='text-muted-foreground size-4 shrink-0' />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className='text-muted-foreground my-auto py-6 text-center'>
              No new or open enquiries.
            </p>
          )}
        </Panel>
        <Panel title='Publishing' action='Schedule' href={settingsUrl('schedule')}>
          <div className='divide-y'>
            {(
              [
                ['Blog', blog, '/admin/blog'],
                ['Projects', projects, '/admin/projects']
              ] as const
            ).map(([label, counts, href]) => (
              <Link
                key={label}
                href={href}
                prefetch={false}
                className='group flex items-center justify-between gap-2 py-3'
              >
                <span className='font-medium group-hover:underline'>{label}</span>
                <span className='text-muted-foreground ml-auto text-xs'>
                  {counts.drafts} {counts.drafts === 1 ? 'draft' : 'drafts'} · {counts.scheduled}{' '}
                  scheduled
                </span>
                <Icons.chevronRight className='text-muted-foreground size-4 shrink-0' />
              </Link>
            ))}
            <Link
              href='/admin/reviews'
              prefetch={false}
              className='group flex items-center justify-between gap-2 py-3'
            >
              <span className='font-medium group-hover:underline'>Reviews</span>
              <span className='text-muted-foreground ml-auto text-xs'>{data.reviews} pending</span>
              <Icons.chevronRight className='text-muted-foreground size-4 shrink-0' />
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}

export function PortfolioDashboard({ initial }: { initial: DashboardReport }) {
  const { data, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) =>
      apiClient<DashboardReport>('/admin/tools/dashboard', { signal, cache: 'no-store' }),
    initialData: initial,
    staleTime: 5000,
    refetchInterval: 60000,
    gcTime: 0,
    retry: false
  });
  if (error instanceof RequestError && [401, 403].includes(error.status))
    return <PageContainer access={false}>{null}</PageContainer>;

  return (
    <PageContainer
      pageTitle='Dashboard'
      pageDescription='Portfolio overview'
      pageHeaderAction={
        <>
          <Link
            href='/admin/portfolio'
            prefetch={false}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            <span
              className={cn(
                'size-2 rounded-full',
                data.maintenance ? 'bg-destructive' : 'bg-primary'
              )}
            />
            {data.maintenance ? 'Maintenance on' : 'Site live'}
          </Link>
          <Link href='/' target='_blank' rel='noopener' className={cn(buttonVariants())}>
            View site <Icons.externalLink />
          </Link>
        </>
      }
    >
      {error && (
        <div role='alert' className='mb-4 flex flex-wrap items-center gap-2 text-sm'>
          Showing the last available data.{' '}
          <Button variant='outline' size='sm' onClick={() => void refetch()}>
            Retry
          </Button>
        </div>
      )}
      <Summary data={data} />
    </PageContainer>
  );
}
