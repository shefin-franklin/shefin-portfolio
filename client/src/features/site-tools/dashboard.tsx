'use client';
import { useSearchParams } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent } from '@/components/ui/card';
import { selectedSetting } from '@/config/site-settings';
import { Security } from './security';
import { Versions, Bin } from './recovery';
import { Health, Activity, Inbox, Search, Analytics } from './reports';
import { Schedule, Screens } from './settings';

import { Bios } from './bios';
const panels = {
  bios: Bios,
  health: Health,
  activity: Activity,
  inbox: Inbox,
  schedule: Schedule,
  analytics: Analytics,
  seo: Search,
  screens: Screens,
  backups: Versions,
  bin: Bin,
  security: Security
};
export function SiteTools() {
  const [active, title, description] = selectedSetting(useSearchParams().get('tab'));
  const Panel = panels[active];
  return (
    <PageContainer pageTitle={title} pageDescription={description}>
      <Card className='min-w-0 shrink-0'>
        <CardContent>
          <Panel />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
