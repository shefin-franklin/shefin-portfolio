import { getSite } from '@/features/portfolio/public-site';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { redirect } from 'next/navigation';
import { MaintenanceState } from '@/components/status-states';

export const metadata = {
  title: 'Down for maintenance'
};

export default async function MaintenancePage() {
  const site = await getSite();
  if (!site.maintenance) redirect('/');
  return (
    <main className='flex min-h-dvh items-center justify-center p-6'>
      <LivePortfolio revision={site.revision} />
      <MaintenanceState />
    </main>
  );
}
