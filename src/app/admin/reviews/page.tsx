import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { redirect } from 'next/navigation';
import { backend, getApplications } from '@/lib/backend';
import type { ReviewData } from '../../../../server/src/workflow';
import { ReviewQueue } from './queue';
export default async function Page() {
  if ((await getApplications()).current.id !== 'portfolio') redirect('/admin/overview');
  const data = await backend<ReviewData>('/admin/reviews');
  return (
    <>
      <LivePortfolio revision={data.approved.revision} />
      <ReviewQueue data={data} />
    </>
  );
}
