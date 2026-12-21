import { details } from '@/features/portfolio/seo/metadata';
import { PortfolioPage } from '@/features/portfolio/portfolio-page';

export const generateMetadata = () => details();

/** Render a crawlable homepage and reuse its revision when live updates start. */
export default function Page() {
  return <PortfolioPage />;
}
