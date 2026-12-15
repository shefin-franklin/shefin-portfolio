'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  IconActivity,
  IconHistory,
  IconChartBar,
  IconInbox,
  IconCalendar,
  IconTrash,
  IconDatabase,
  IconSearch,
  IconShieldLock,
  IconAlertTriangle
} from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Security } from './security';
import { Versions, Bin } from './recovery';
import { Health, Activity, Inbox, Search, Analytics } from './reports';
import { Schedule, Screens } from './settings';
const groups = [
  {
    name: 'Monitoring',
    tools: [
      [
        'health',
        'System health',
        IconActivity,
        Health,
        'Updates every 15 seconds. Mail status reflects the last delivery attempt.'
      ],
      [
        'activity',
        'Activity',
        IconHistory,
        Activity,
        'Latest 150 actions and service errors. Records expire after 90 days.'
      ],
      ['analytics', 'Analytics', IconChartBar, Analytics, 'Most viewed pages in the past 30 days.'],
      [
        'seo',
        'SEO',
        IconSearch,
        Search,
        'Review page titles, descriptions and links. Length warnings are guidelines.'
      ]
    ]
  },
  {
    name: 'Publishing',
    tools: [
      [
        'inbox',
        'Inbox',
        IconInbox,
        Inbox,
        'Latest 200 visitor enquiries. Messages expire after 180 days.'
      ],
      [
        'schedule',
        'Schedule',
        IconCalendar,
        Schedule,
        'Maintenance and publication times use your device’s local time zone.'
      ],
      [
        'screens',
        'Error pages',
        IconAlertTriangle,
        Screens,
        'Leave any field blank to use the default text.'
      ]
    ]
  },
  {
    name: 'Protection',
    tools: [
      [
        'backups',
        'Backups',
        IconDatabase,
        Versions,
        'Version history for the past 30 days. Download important copies for storage off site.'
      ],
      [
        'bin',
        'Recycle bin',
        IconTrash,
        Bin,
        'Recover removed entries as drafts. Renamed addresses also appear here.'
      ],
      [
        'security',
        'Security',
        IconShieldLock,
        Security,
        'Manage two-factor authentication and your active sessions.'
      ]
    ]
  }
] as const;
const tools = groups.flatMap((group) => [...group.tools]);
export function SiteTools() {
  const router = useRouter();
  const tab = useSearchParams().get('tab');
  const [active, title, , Panel, description] = tools.find(([id]) => id === tab) ?? tools[0];
  return (
    <PageContainer pageTitle='Site tools' pageDescription='Manage your portfolio and account.'>
      <div className='grid min-w-0 items-start gap-5 lg:grid-cols-[12rem_minmax(0,1fr)]'>
        <nav aria-label='Site tools' className='hidden space-y-5 lg:block'>
          {groups.map((group) => (
            <div key={group.name} className='space-y-1'>
              <h2 className='px-2 py-1 text-xs font-medium text-muted-foreground'>{group.name}</h2>
              {group.tools.map(([id, label, Icon]) => (
                <Link
                  key={id}
                  href={'/admin/tools?tab=' + id}
                  aria-current={active === id ? 'page' : undefined}
                  className={cn(
                    buttonVariants({ variant: active === id ? 'secondary' : 'ghost' }),
                    'w-full justify-start gap-2'
                  )}
                  prefetch={false}
                >
                  <Icon aria-hidden />
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <select
          aria-label='Choose site tool'
          value={active}
          className='w-full rounded-md border bg-background px-3 py-2 text-sm lg:hidden'
          onChange={(e) => router.push('/admin/tools?tab=' + e.target.value)}
        >
          {groups.map((group) => (
            <optgroup key={group.name} label={group.name}>
              {group.tools.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <Card className='min-w-0'>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className='min-w-0'>
            <Panel />
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
