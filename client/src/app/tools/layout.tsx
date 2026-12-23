import { Showcase } from '@/components/showcase/showcase';
import { getSite, offline } from '@/features/portfolio/public-site';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { MaintenanceState } from '@/components/status-states';
import type { ReactNode } from 'react';
export default async function Layout({ children }: { children: ReactNode }) {
  const site = await getSite('home');
  return (
    <>
      <LivePortfolio revision={site === offline ? null : site.revision} />
      {site.maintenance ? (
        <main className='grid min-h-dvh place-items-center'>
          <MaintenanceState />
        </main>
      ) : (
        <Showcase name={site.name} github={site.github}>
          {children}
        </Showcase>
      )}
    </>
  );
}
