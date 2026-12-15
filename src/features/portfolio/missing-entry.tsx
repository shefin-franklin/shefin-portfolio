import { NotFoundState } from '@/components/status-states';
import { LivePortfolio } from './live-portfolio';
import { getSite, offline } from './public-site';

// An unpublished entry can be restored while the visitor still has its URL open.
export default async function MissingEntry() {
  const site = await getSite();
  return (
    <main className='flex min-h-dvh items-center justify-center p-6'>
      <LivePortfolio missing revision={site === offline ? null : site.revision} />
      <NotFoundState />
    </main>
  );
}
