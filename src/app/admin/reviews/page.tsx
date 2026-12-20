import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { backend, requirePortfolio } from '@/lib/backend';
import type { ReviewData } from '../../../../server/src/workflow';
import { ReviewQueue } from './queue';
export default async function Page() {
  await requirePortfolio();
  const data = await backend<ReviewData>('/admin/reviews');
  return (
    <>
      <LivePortfolio revision={data.approved.revision} />
      <ReviewQueue data={data} />
    </>
  );
}
