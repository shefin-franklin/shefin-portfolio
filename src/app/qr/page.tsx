import type { Metadata } from 'next';
import { Showcase } from '@/app/showcase';
import { siteOrigin } from '@/app/site-origin';
import { qrProject } from '@/features/qr/project';
import { Studio } from '@/features/qr/studio';
import { getSite, offline } from '@/features/portfolio/public-site';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { MaintenanceState } from '@/components/status-states';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: qrProject.title,
    description: qrProject.summary,
    robots: { index: true, follow: true },
    alternates: { canonical: (await siteOrigin()) + '/qr' }
  };
}

export default async function Generator() {
  const [site, origin] = await Promise.all([getSite(), siteOrigin()]);
  return (
    <>
      {site !== offline && <LivePortfolio revision={site.revision} />}
      {site.maintenance ? (
        <main className='grid min-h-dvh place-items-center'>
          <MaintenanceState />
        </main>
      ) : (
        <Showcase github={site.github} name={site.name}>
          <Studio origin={origin} />
        </Showcase>
      )}
    </>
  );
}
