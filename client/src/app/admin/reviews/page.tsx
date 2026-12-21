import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { backend, requirePortfolio } from '@/lib/backend';
import type { ReviewData } from '#shared/workflow';
import { ReviewQueue } from '@/features/portfolio/admin/review-queue';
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
