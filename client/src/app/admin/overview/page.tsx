import Link from 'next/link';
import { Icons } from '@/components/icons';
import PageContainer from '@/components/layout/page-container';
import { settingsUrl } from '@/config/site-settings';
import { backend, getApplications } from '@/lib/backend';
import type { PublicationCounts, WorkspaceOverview } from '#shared/overview';

export const metadata = { title: 'Dashboard' };

type Metric = {
  label: string;
  value: number | string;
  detail: string;
  href: string;
  icon: keyof typeof Icons;
};

function Metrics({ items }: { items: Metric[] }) {
  return (
    <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
      {items.map(({ label, value, detail, href, icon }) => {
        const Icon = Icons[icon];
        return (
          <Link
            key={label}
            href={href}
            prefetch={false}
            className='bg-card text-card-foreground hover:bg-accent focus-visible:ring-ring group rounded-xl border p-5 shadow-sm transition-colors focus-visible:ring-2'
          >
            <div className='flex items-center gap-2 text-sm font-medium'>
              <Icon aria-hidden className='text-muted-foreground size-4' />
              {label}
              <Icons.arrowRight
                aria-hidden
                className='text-muted-foreground ml-auto size-4 transition-transform group-hover:translate-x-0.5'
              />
            </div>
            <p className='mt-4 text-2xl font-semibold tracking-tight tabular-nums'>{value}</p>
            <p className='text-muted-foreground mt-1 text-sm'>{detail}</p>
          </Link>
        );
      })}
    </div>
  );
}

function publishingDetail({ drafts, scheduled }: PublicationCounts) {
  return drafts + (drafts === 1 ? ' draft' : ' drafts') + ' · ' + scheduled + ' scheduled';
}

export default async function OverviewPage() {
  const [{ current }, summary] = await Promise.all([
    getApplications(),
    backend<WorkspaceOverview>('/overview')
  ]);
  const site = summary.portfolio;
  return (
    <PageContainer pageTitle='Dashboard' pageDescription={current.name}>
      {site && (
        <Metrics
          items={[
            {
              label: 'Published posts',
              value: site.blog.live,
              detail: publishingDetail(site.blog),
              icon: 'post',
              href: '/admin/blog'
            },
            {
              label: 'Live projects',
              value: site.projects.live,
              detail: publishingDetail(site.projects),
              icon: 'code',
              href: '/admin/projects'
            },
            {
              label: 'Inbox',
              value: site.unread,
              detail: 'New enquiries',
              icon: 'mail',
              href: settingsUrl('inbox')
            },
            {
              label: 'Site status',
              value: site.maintenance ? 'Maintenance' : 'Live',
              detail: 'Manage schedule',
              icon: 'calendar',
              href: settingsUrl('schedule')
            }
          ]}
        />
      )}
      <h2 className='mt-6 mb-3 text-lg font-semibold'>Workspace</h2>
      <Metrics
        items={[
          {
            label: 'Products',
            value: summary.products,
            detail: 'View catalog',
            icon: 'product',
            href: '/admin/product'
          },
          {
            label: 'Users',
            value: summary.users,
            detail: 'View directory',
            icon: 'teams',
            href: '/admin/users'
          },
          {
            label: 'Open tasks',
            value: summary.openTasks,
            detail: 'Backlog and in progress',
            icon: 'kanban',
            href: '/admin/kanban'
          },
          {
            label: 'Completed tasks',
            value: summary.completedTasks,
            detail: 'View board',
            icon: 'dashboard',
            href: '/admin/kanban'
          }
        ]}
      />
    </PageContainer>
  );
}
