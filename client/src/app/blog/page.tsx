import { details } from '@/features/portfolio/seo/metadata';
import { PortfolioPage } from '@/features/portfolio/portfolio-page';
export const generateMetadata = () => details('blog');
/** Render the published blog listing and subscribe to that section only. */
export default function Page() {
  return <PortfolioPage section='blog' />;
}
