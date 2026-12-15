'use client';
import { useState } from 'react';
import PageContainer from '@/components/layout/page-container';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Security } from './security';
import { Versions, Bin } from './recovery';
import { Health, Activity, Inbox, Search, Analytics } from './reports';
import { Schedule, Screens } from './settings';

const tabs = [
  [
    'System health',
    'Updates every 15 seconds. Mail status reflects the last delivery attempt.',
    Health
  ],
  ['Activity', 'Latest 150 actions and service errors. Records expire after 90 days.', Activity],
  [
    'Backups',
    'Version history for the past 30 days. Download important copies for storage off site.',
    Versions
  ],
  [
    'Recycle bin',
    'Recover removed posts and projects from retained versions. Renamed addresses also appear here.',
    Bin
  ],
  ['Schedule', 'Maintenance and publication times use your device’s local time zone.', Schedule],
  ['Inbox', 'Latest 200 visitor enquiries. Messages expire after 180 days.', Inbox],
  ['Analytics', 'Most viewed pages in the past 30 days.', Analytics],
  ['SEO', 'Review page titles, descriptions and links. Length warnings are guidelines.', Search],
  ['Error pages', 'Leave any field blank to use the default text.', Screens],
  ['Security', 'Manage two-factor authentication and your active sessions.', Security]
] as const;
export function SiteTools() {
  const [active, select] = useState(0);
  const [title, description, Panel] = tabs[active];
  return (
    <PageContainer pageTitle='Site tools' pageDescription='Manage your portfolio and account.'>
      <nav aria-label='Site tools' className='mb-5 flex flex-wrap gap-1'>
        {tabs.map(([label], i) => (
          <Button
            key={label}
            size='sm'
            variant={i === active ? 'secondary' : 'ghost'}
            aria-pressed={i === active}
            onClick={() => select(i)}
          >
            {label}
          </Button>
        ))}
      </nav>
      <Card className='shrink-0'>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Panel />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
