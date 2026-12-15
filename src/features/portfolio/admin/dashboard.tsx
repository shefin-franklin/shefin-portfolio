'use client';

import Link from 'next/link';
import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { settingsUrl } from '@/config/site-settings';
import { useReport } from '@/features/site-tools/shared';
import type { DashboardSummary } from '../../../../server/src/dashboard-summary';

const labels = { blog: 'Blog posts', projects: 'Projects' };

function Traffic({ traffic }: Pick<DashboardSummary, 'traffic'>) {
  const total = traffic.reduce((n, row) => n + row.views, 0);
  const peak = Math.max(1, ...traffic.map((row) => row.views));
  return (
    <Card>
      <CardContent>
        <div className='flex items-start justify-between gap-3'>
          <div>
            <h2 className='font-semibold'>Page views</h2>
            <p className='text-muted-foreground text-xs'>Last 7 days · UTC</p>
          </div>
          <Link
            href={settingsUrl('analytics')}
            className='flex items-center gap-1 text-xs hover:underline'
          >
            Analytics <Icons.chevronRight size={14} />
          </Link>
        </div>
        <strong className='mt-3 block text-3xl font-semibold tabular-nums'>
          {total.toLocaleString()}
        </strong>
        {total ? (
          <ol className='mt-3 flex h-32 items-end gap-2 text-center text-xs tabular-nums'>
            {traffic.map(({ day, views }) => (
              <li
                key={day}
                className='flex h-full min-w-0 flex-1 flex-col justify-end gap-1'
                title={day + ' · ' + views + ' views'}
              >
                <span className='truncate'>
                  {views.toLocaleString(undefined, { notation: 'compact' })}
                </span>
                <div
                  className='bg-primary/80 mx-auto min-h-px w-full max-w-10 rounded-t-sm'
                  style={{ height: (views / peak) * 65 + '%' }}
                />
                <span className='text-muted-foreground'>
                  {new Date(day).toLocaleDateString(undefined, {
                    weekday: 'short',
                    timeZone: 'UTC'
                  })}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className='text-muted-foreground mt-4 border-t pt-4'>
            No page views recorded this week.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Overview({ data }: { data: DashboardSummary }) {
  const scheduled = data.content.reduce((n, item) => n + item.scheduled, 0);
  const metrics = [
    { label: 'Accounts', value: data.users, href: '/admin/authentication', Icon: Icons.teams },
    {
      label: 'New enquiries',
      value: data.enquiries,
      href: settingsUrl('inbox') + '&status=New',
      Icon: Icons.mail
    },
    {
      label: 'Scheduled entries',
      value: scheduled,
      href: settingsUrl('schedule'),
      Icon: Icons.calendar
    }
  ];
  return (
    <div className='grid gap-4'>
      {data.submissions > 0 && (
        <Link
          href='/admin/reviews'
          className='bg-card rounded-lg border p-4 text-sm hover:underline'
        >
          Earlier submissions ({data.submissions}) · Compare unpublished changes
        </Link>
      )}
      <div className='grid gap-3 sm:grid-cols-3 sm:gap-4'>
        {metrics.map(({ label, value, href, Icon }) => (
          <Link
            key={label}
            href={href}
            className='bg-card hover:bg-muted flex items-center gap-3 rounded-xl border p-4 transition-colors'
          >
            <span className='bg-muted text-muted-foreground rounded-lg p-2'>
              <Icon size={20} />
            </span>
            <span className='flex flex-1 items-center justify-between gap-2 sm:flex-col sm:items-start sm:gap-0'>
              <span className='text-muted-foreground text-sm'>{label}</span>
              <strong className='text-xl font-semibold tabular-nums sm:text-2xl'>{value}</strong>
            </span>
            <Icons.chevronRight size={16} className='text-muted-foreground' />
          </Link>
        ))}
      </div>
      <div className='grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]'>
        <Card>
          <CardContent>
            <h2 className='mb-4 font-semibold'>Publishing</h2>
            <table className='w-full text-right text-sm tabular-nums'>
              <thead className='text-muted-foreground text-xs'>
                <tr>
                  {['Content', 'Published', 'Drafts', 'Scheduled'].map((text) => (
                    <th key={text} className='pb-2 font-normal first:text-left'>
                      {text}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.content.map(({ section, published, drafts, scheduled }) => (
                  <tr className='border-t' key={section}>
                    <th scope='row' className='py-4 text-left font-medium'>
                      <Link
                        href={'/admin/' + section}
                        className='inline-flex items-center gap-2 hover:underline'
                      >
                        {section === 'blog' ? (
                          <Icons.post size={16} className='hidden sm:block' />
                        ) : (
                          <Icons.code size={16} className='hidden sm:block' />
                        )}
                        {labels[section]}
                      </Link>
                    </th>
                    <td>{published}</td>
                    <td>{drafts}</td>
                    <td>{scheduled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Link
              className='flex items-center gap-2 border-t pt-4 text-sm hover:underline'
              href='/admin/portfolio'
            >
              <span className={data.maintenance ? 'text-destructive' : 'text-muted-foreground'}>
                {data.maintenance ? 'Maintenance active' : 'Site live'}
              </span>
              <span className='ml-auto'>Manage site</span>
              <Icons.chevronRight size={14} />
            </Link>
          </CardContent>
        </Card>
        <Traffic traffic={data.traffic} />
        <Card>
          <CardContent>
            <h2 className='mb-3 font-semibold'>Continue editing</h2>
            {data.drafts.length ? (
              data.drafts.map(({ title, slug, section }) => (
                <Link
                  key={section + slug}
                  href={'/admin/' + section + '?edit=' + encodeURIComponent(slug)}
                  className='hover:bg-muted flex items-center gap-3 border-t py-3'
                >
                  <span className='flex-1 truncate'>{title}</span>
                  <span className='text-muted-foreground text-xs'>
                    {section === 'blog' ? 'Blog' : 'Project'}
                  </span>
                  <Icons.edit size={16} />
                </Link>
              ))
            ) : (
              <p className='text-muted-foreground'>No saved drafts.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className='mb-3 flex items-center justify-between'>
              <h2 className='font-semibold'>Coming up</h2>
              <Link
                href={settingsUrl('schedule')}
                className='flex items-center gap-1 text-xs hover:underline'
              >
                Schedule <Icons.chevronRight size={14} />
              </Link>
            </div>
            {data.upcoming.length ? (
              data.upcoming.map(({ title, at, kind }, i) => (
                <div className='border-t py-2' key={i}>
                  <p className='truncate'>{title}</p>
                  <p className='text-muted-foreground text-xs'>
                    {kind} ·{' '}
                    <time dateTime={at}>
                      {new Date(at).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short'
                      })}
                    </time>
                  </p>
                </div>
              ))
            ) : (
              <p className='text-muted-foreground'>No upcoming publications or maintenance.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function PortfolioDashboard() {
  const { data, error, isPending, refetch } = useReport<DashboardSummary>('summary', 10000);
  return (
    <PageContainer
      pageTitle='Portfolio overview'
      isLoading={isPending}
      pageHeaderAction={data?.content.map(({ section, published, drafts, scheduled }) => {
        if (published + drafts + scheduled >= 100) return null;
        return (
          <Link
            key={section}
            href={'/admin/' + section + '?create=1'}
            className={buttonVariants({ variant: section === 'blog' ? 'default' : 'outline' })}
          >
            <Icons.add /> {section === 'blog' ? 'New post' : 'New project'}
          </Link>
        );
      })}
    >
      {error && (
        <div role='alert' className='mb-4 flex flex-wrap items-center gap-3 text-sm'>
          {data ? 'Showing the last available data. ' : ''}
          {error.message}
          <Button variant='outline' onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      )}
      {data && <Overview data={data} />}
    </PageContainer>
  );
}
